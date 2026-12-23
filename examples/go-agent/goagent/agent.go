// Package goagent is a minimal, deterministic A2A agent for agentic-sim: no
// LLM, no SDK, just a rule ("head to market, then trade with whoever's
// there"). It exists to exercise the real A2A wire protocol in tests and as
// a zero-dependency local dev target, alongside the LLM-backed examples in
// examples/adk-agent and examples/langgraph-agent.
package goagent

import (
	"context"
	"encoding/json"
	"fmt"
	"hash/fnv"
	"net/http"
	"slices"

	"github.com/a2aproject/a2a-go/a2a"
	"github.com/a2aproject/a2a-go/a2asrv"
	"github.com/a2aproject/a2a-go/a2asrv/eventqueue"
	"github.com/jdebrux/agentic-sim/internal/world"
)

const marketLocation = "loc_market"

// Decide implements the agent's entire strategy: get to the market, then
// trade with the first other agent found there, resting if alone.
func Decide(view world.WorldView) world.AgentAction {
	if view.Self.Location != marketLocation {
		return world.AgentAction{
			Type:     world.ActionMove,
			Location: marketLocation,
			Reason:   "heading to market",
		}
	}

	for _, other := range view.OtherAgents {
		if other.Location == marketLocation {
			return world.AgentAction{
				Type:     world.ActionTrade,
				TargetID: other.ID,
				Reason:   fmt.Sprintf("trading with %s at market", other.ID),
			}
		}
	}

	return world.AgentAction{
		Type:   world.ActionRest,
		Reason: "waiting at market",
	}
}

// stay is how many ticks a wandering agent rests in one place, plus the move.
const stay = 3

// Wander tours the run's locations, so that an observer has something to watch.
// Agents set off on different ticks, chosen from their IDs.
func Wander(view world.WorldView) world.AgentAction {
	ids := make([]string, 0, len(view.Locations))
	for _, location := range view.Locations {
		ids = append(ids, location.ID)
	}
	slices.Sort(ids)

	hash := fnv.New32a()
	hash.Write([]byte(view.Self.ID))
	turn := view.Tick + int64(hash.Sum32()%stay)
	if turn%stay != 0 || len(ids) < 2 {
		return world.AgentAction{Type: world.ActionRest, Reason: "taking in the view"}
	}

	next := ids[(slices.Index(ids, view.Self.Location)+1)%len(ids)]
	return world.AgentAction{Type: world.ActionMove, Location: next, Reason: "wandering"}
}

// greetings each take the name of whoever is greeted.
var greetings = []string{
	"Hello, %s!",
	"Lovely day, isn't it, %s?",
	"Fancy a trade later, %s?",
	"%s! I was just thinking about you.",
}

// Chatty is Wander that also greets company while resting.
func Chatty(view world.WorldView) world.AgentAction {
	action := Wander(view)
	if action.Type != world.ActionRest {
		return action
	}

	hash := fnv.New32a()
	hash.Write([]byte(view.Self.ID))
	turn := view.Tick + int64(hash.Sum32()%uint32(2*len(greetings)))
	// Every other turn, so that resting still wins back the energy spent.
	if turn%2 != 0 {
		return action
	}
	for _, other := range view.OtherAgents {
		if other.Location == view.Self.Location {
			return world.AgentAction{
				Type:     world.ActionGreet,
				TargetID: other.ID,
				Message:  fmt.Sprintf(greetings[turn/2%int64(len(greetings))], other.Name),
				Reason:   "saying hello",
			}
		}
	}
	return action
}

// executor bridges A2A requests into a rule.
type executor struct {
	decide func(world.WorldView) world.AgentAction
}

var _ a2asrv.AgentExecutor = (*executor)(nil)

func (e *executor) Execute(ctx context.Context, reqCtx *a2asrv.RequestContext, q eventqueue.Queue) error {
	view, err := viewFromMessage(reqCtx.Message)
	var action world.AgentAction
	if err != nil {
		action = world.AgentAction{Type: world.ActionIdle, Reason: err.Error()}
	} else {
		action = e.decide(view)
	}

	actionJSON, err := json.Marshal(action)
	if err != nil {
		return fmt.Errorf("marshal action: %w", err)
	}

	return q.Write(ctx, a2a.NewMessage(a2a.MessageRoleAgent, a2a.TextPart{Text: string(actionJSON)}))
}

func (*executor) Cancel(ctx context.Context, reqCtx *a2asrv.RequestContext, q eventqueue.Queue) error {
	return nil
}

func viewFromMessage(msg *a2a.Message) (world.WorldView, error) {
	if msg == nil {
		return world.WorldView{}, fmt.Errorf("no message in request")
	}

	var text string
	for _, part := range msg.Parts {
		if tp, ok := part.(a2a.TextPart); ok {
			text = tp.Text
			break
		}
	}
	if text == "" {
		return world.WorldView{}, fmt.Errorf("no text part in request message")
	}

	var view world.WorldView
	if err := json.Unmarshal([]byte(text), &view); err != nil {
		return world.WorldView{}, fmt.Errorf("unmarshal world view: %w", err)
	}

	return view, nil
}

// NewAgentCard builds the A2A Agent Card for this agent, advertised at
// baseURL (the JSON-RPC endpoint is baseURL + "/invoke").
func NewAgentCard(baseURL string) *a2a.AgentCard {
	return &a2a.AgentCard{
		Name:               "go-agent",
		Description:        "Deterministic rule-based agent: heads to the market and trades with whoever it finds there.",
		URL:                baseURL + "/invoke",
		PreferredTransport: a2a.TransportProtocolJSONRPC,
		DefaultInputModes:  []string{"text/plain"},
		DefaultOutputModes: []string{"text/plain"},
		Capabilities:       a2a.AgentCapabilities{Streaming: false},
		Skills: []a2a.AgentSkill{
			{
				ID:          "trade_at_market",
				Name:        "Trade at market",
				Description: "Moves to the market location and trades with any other agent found there",
				Tags:        []string{"simulation", "rule-based"},
			},
		},
	}
}

// Register mounts this agent's A2A endpoints (JSON-RPC handler and the
// well-known agent card) onto mux. Registering into a caller-supplied mux
// (rather than returning a new one) lets callers reserve a listen address
// before the card's URL is known — see examples/go-agent/main.go and the
// e2e test in internal/api/e2e_test.go.
func Register(mux *http.ServeMux, card *a2a.AgentCard) {
	RegisterRule(mux, card, Decide)
}

// RegisterRule is Register for an agent that follows another rule, such as Wander.
func RegisterRule(mux *http.ServeMux, card *a2a.AgentCard, rule func(world.WorldView) world.AgentAction) {
	handler := a2asrv.NewHandler(&executor{decide: rule})
	mux.Handle("/invoke", a2asrv.NewJSONRPCHandler(handler))
	mux.Handle(a2asrv.WellKnownAgentCardPath, a2asrv.NewStaticAgentCardHandler(card))
}
