package simulation

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"slices"
	"sync"
	"time"

	"github.com/jdebrux/agentic-sim/internal/telemetry"
	"github.com/jdebrux/agentic-sim/internal/world"
	"go.opentelemetry.io/otel"
	"go.opentelemetry.io/otel/attribute"
	"go.opentelemetry.io/otel/codes"
)

// AgentClient defines how the engine communicates with an external agent.
// Phase 1 uses a stub implementation; Phase 3 wires it to A2A.
type AgentClient interface {
	GetID() string
	GetName() string
	Decide(ctx context.Context, view world.WorldView) (world.AgentAction, error)
}

// AgentRegistration is how agents enter the sim.
type AgentRegistration struct {
	ID           string       `json:"id"`
	Name         string       `json:"name"`
	Location     string       `json:"location"`
	Traits       world.Traits `json:"traits"`
	Goals        []string     `json:"goals"`
	Energy       int          `json:"energy"`
	Credits      int          `json:"credits"`
	AgentCardURL string       `json:"agent_card_url,omitempty"`
	// Model is what the caller says is behind the agent. It is only reported to
	// observers: nothing checks it, and agents never see it.
	Model string `json:"model,omitempty"`
}

// Engine manages the simulation lifecycle.
type Engine struct {
	World   *world.World
	Clients []AgentClient
	Tick    time.Duration
	Metrics Metrics
	// RunID identifies this run for observability: it's set as a run_id
	// attribute on every span and metric the engine and its agent clients
	// record, so a single run's activity can be isolated in traces/metrics.
	// Set by the Manager; zero-value is fine for direct Engine use (no
	// attribute is added).
	RunID string
	// DecisionTimeout bounds how long a single agent's Decide call may run
	// before the engine gives up on it and substitutes idle. Defaults to
	// Tick when zero, so one slow or hung agent can delay a tick but never
	// stalls the simulation indefinitely.
	DecisionTimeout time.Duration
	// MemoryEvents is how many witnessed events each agent is told. Zero means
	// only the last tick's.
	MemoryEvents int
	// OnEvent, if set, is invoked synchronously with every event the engine
	// records, in tick order. Used by the Manager to fan events out to
	// history buffers and live subscribers (e.g. the SSE stream endpoint).
	// Published events (their Payload map and any slices reachable from it)
	// are never mutated afterward — this lets subscribers hold onto them
	// safely while the engine keeps mutating World on later ticks.
	OnEvent func(world.Event)
}

// Metrics captures basic counters for observability.
type Metrics struct {
	Ticks  int64
	Events int64
}

// EngineConfig toggles engine behavior.
type EngineConfig struct {
	Tick            time.Duration
	DecisionTimeout time.Duration
	// MemoryEvents is nil for world.DefaultMemoryEvents.
	MemoryEvents *int
	Agents       []AgentRegistration
	Locations    []world.Location
}

// NewEngine initializes a new simulation engine with defaults.
func NewEngine() *Engine {
	return NewEngineWithConfig(EngineConfig{})
}

// NewEngineWithConfig creates an engine from config.
func NewEngineWithConfig(cfg EngineConfig) *Engine {
	w := world.NewWorld()

	locations := cfg.Locations
	if len(locations) == 0 {
		locations = defaultLocations()
	}
	w.Locations = make(map[string]world.Location, len(locations))
	for _, loc := range locations {
		w.Locations[loc.ID] = loc
	}

	agents := cfg.Agents
	if len(agents) == 0 {
		agents = defaultAgents()
	}
	for _, a := range agents {
		w.Agents[a.ID] = &world.AgentState{
			ID:       a.ID,
			Name:     a.Name,
			Location: a.Location,
			Traits:   a.Traits,
			Goals:    a.Goals,
			Energy:   a.Energy,
			Credits:  a.Credits,
		}
	}

	memory := world.DefaultMemoryEvents
	if cfg.MemoryEvents != nil {
		memory = *cfg.MemoryEvents
	}

	return &Engine{
		MemoryEvents:    memory,
		World:           w,
		Tick:            tickOrDefault(cfg.Tick, 1*time.Second),
		DecisionTimeout: cfg.DecisionTimeout,
	}
}

func defaultLocations() []world.Location {
	return []world.Location{
		{ID: "loc_default", Name: "Central Plaza", Description: "A neutral starting point for all agents."},
		{ID: "loc_market", Name: "Marketplace", Description: "Bustling area for trading and chatting."},
		{ID: "loc_park", Name: "Park", Description: "A quiet green space for strolling."},
	}
}

func defaultAgents() []AgentRegistration {
	return []AgentRegistration{
		{
			ID:       "agent-alice",
			Name:     "Alice",
			Location: "loc_default",
			Traits:   world.Traits{Friendliness: 5, Curiosity: 5},
			Goals:    []string{"explore", "socialize"},
			Energy:   100,
			Credits:  10,
		},
		{
			ID:       "agent-bob",
			Name:     "Bob",
			Location: "loc_default",
			Traits:   world.Traits{Friendliness: 5, Curiosity: 5},
			Goals:    []string{"explore", "socialize"},
			Energy:   100,
			Credits:  10,
		},
	}
}

func tickOrDefault(t time.Duration, def time.Duration) time.Duration {
	if t > 0 {
		return t
	}
	return def
}

// Run starts the simulation loop for a given duration.
func (e *Engine) Run(ctx context.Context, duration time.Duration) {
	tracer := otel.Tracer("simulation.engine")

	ctx = telemetry.WithRunID(ctx, e.RunID)
	ctx, runSpan := tracer.Start(ctx, "simulation.run")
	runSpan.SetAttributes(attribute.String("run_id", e.RunID))
	defer runSpan.End()

	ticker := time.NewTicker(e.Tick)
	defer ticker.Stop()

	// Agents that keep their own memory tell runs apart by world ID.
	if e.RunID != "" {
		e.World.ID = "world-" + e.RunID
	}

	end := time.After(duration)

	e.emitSnapshot()

	for step := 0; ; step++ {
		select {
		case <-ctx.Done():
			slog.Info("simulation stopped by context")
			return
		case <-end:
			slog.Info("simulation duration complete")
			return
		case <-ticker.C:
			slog.Info("simulation tick", "step", step, "timestep", e.World.Timestep)

			ctx, span := tracer.Start(ctx, "simulation.tick")
			span.SetAttributes(
				attribute.Int("tick.step", step),
				attribute.Int64("world.timestep", e.World.Timestep),
				attribute.Int("agent.count", len(e.Clients)),
				attribute.String("run_id", e.RunID),
			)

			actions := e.decideActions(ctx)

			e.applyActions(ctx, actions)
			e.World.Advance(ctx)
			e.Metrics.Ticks++
			telemetry.RecordTick(ctx)
			e.emitSnapshot()

			span.End()
		}
	}
}

// emitSnapshot publishes a world.EventTypeTick event carrying a deep-copied
// world.WorldSnapshot through OnEvent. It intentionally does not call
// World.AddEvent or increment Metrics.Events: tick snapshots are for
// external observers (e.g. the UI), not for agents, and appending them to
// World.Events would flood every agent's WorldView.RecentEvents with full
// world dumps instead of action history.
func (e *Engine) emitSnapshot() {
	if e.OnEvent == nil {
		return
	}
	snap := world.Snapshot(e.World)
	e.OnEvent(world.Event{
		ID:        fmt.Sprintf("evt-tick-%d-%d", snap.Timestep, time.Now().UnixNano()),
		WorldID:   e.World.ID,
		Tick:      snap.Timestep,
		Timestamp: time.Now(),
		Type:      world.EventTypeTick,
		Payload:   map[string]any{"snapshot": snap},
	})
}

// decideActions asks every client to decide its action concurrently, each
// bounded by decisionTimeout, and returns the results in client order so
// action application stays deterministic. All clients decide off the same
// pre-tick world snapshot, since no writes happen until after this returns.
func (e *Engine) decideActions(ctx context.Context) []world.AgentAction {
	actions := make([]world.AgentAction, len(e.Clients))

	var wg sync.WaitGroup
	wg.Add(len(e.Clients))
	for i, client := range e.Clients {
		go func(i int, client AgentClient) {
			defer wg.Done()
			actions[i] = e.decideOne(ctx, client)
		}(i, client)
	}
	wg.Wait()

	return actions
}

// decideOne runs a single client's Decide call under decisionTimeout,
// degrading to idle if it errors or times out so one bad agent never stalls
// the tick loop.
func (e *Engine) decideOne(ctx context.Context, client AgentClient) world.AgentAction {
	view := world.NewWorldView(e.World, client.GetID(), e.MemoryEvents)

	decideCtx, cancel := context.WithTimeout(ctx, e.decisionTimeout())
	defer cancel()

	action, err := client.Decide(decideCtx, view)
	if err != nil {
		reason := "decision error"
		if errors.Is(err, context.DeadlineExceeded) {
			reason = "decision timed out"
		}
		slog.Warn("agent decision failed",
			"agent", client.GetID(),
			"error", err,
		)
		return world.AgentAction{
			ActorID: client.GetID(),
			Type:    world.ActionIdle,
			Reason:  reason,
		}
	}
	return action
}

// decisionTimeout returns the configured per-agent decision budget, falling
// back to the tick duration so decisions can't outlast the tick they belong to.
func (e *Engine) decisionTimeout() time.Duration {
	return tickOrDefault(e.DecisionTimeout, e.Tick)
}

// applyActions applies a tick's actions, moves last: agents who were together
// when they decided can still reach each other. Otherwise client order holds.
func (e *Engine) applyActions(ctx context.Context, actions []world.AgentAction) {
	start := e.locations()
	moving := func(a world.AgentAction) int {
		if a.Type == world.ActionMove {
			return 1
		}
		return 0
	}
	ordered := slices.Clone(actions)
	slices.SortStableFunc(ordered, func(a, b world.AgentAction) int { return moving(a) - moving(b) })
	for _, action := range ordered {
		e.handleAction(ctx, action, start)
	}
}

// locations returns where each agent is now.
func (e *Engine) locations() map[string]string {
	at := make(map[string]string, len(e.World.Agents))
	for id, agent := range e.World.Agents {
		at[id] = agent.Location
	}
	return at
}

// witnesses returns who may see an action: its actor alone if it failed.
// Otherwise also whoever was where it happened when the tick began, which for
// a move is both ends, and whoever it was aimed at.
func witnesses(action world.AgentAction, at map[string]string, failed bool) []string {
	seen := []string{action.ActorID}
	if failed {
		return seen
	}
	for id, location := range at {
		here := location == at[action.ActorID] ||
			(action.Type == world.ActionMove && location == action.Location)
		if id != action.ActorID && (here || id == action.TargetID) {
			seen = append(seen, id)
		}
	}
	return seen
}

// handleAction applies an agent action to the world and records an event. start
// is where every agent was when the tick began.
func (e *Engine) handleAction(ctx context.Context, action world.AgentAction, start map[string]string) {
	tracer := otel.Tracer("simulation.engine")
	ctx, span := tracer.Start(ctx, "world.apply_action")
	defer span.End()

	span.SetAttributes(
		attribute.String("action.type", string(action.Type)),
		attribute.String("actor.id", action.ActorID),
		attribute.String("target.id", action.TargetID),
		attribute.String("action.location", action.Location),
	)

	event := world.Event{
		ID:        fmt.Sprintf("evt-%d-%d", e.World.Timestep, time.Now().UnixNano()),
		WorldID:   e.World.ID,
		Tick:      e.World.Timestep,
		Timestamp: time.Now(),
		Type:      string(action.Type),
		ActorID:   action.ActorID,
		TargetID:  action.TargetID,
		Payload: map[string]any{
			"tool":      action.ToolName,
			"tool_args": action.ToolArgs,
			"message":   action.Message,
			"location":  action.Location,
			"reason":    action.Reason,
		},
	}

	var err error

	switch action.Type {
	case world.ActionMove:
		err = e.World.MoveAgent(action.ActorID, action.Location)
		e.applyEnergyDelta(&event, action.ActorID, -5)
	case world.ActionInteract, world.ActionGreet:
		actor, ok := e.World.GetAgent(action.ActorID)
		if !ok {
			err = fmt.Errorf("actor %s not found for interaction", action.ActorID)
			break
		}
		if action.TargetID == "" {
			err = fmt.Errorf("interaction requires target")
			break
		}
		if action.TargetID == action.ActorID {
			err = fmt.Errorf("interaction requires another agent")
			break
		}
		target, ok := e.World.GetAgent(action.TargetID)
		if !ok {
			err = fmt.Errorf("target %s not found for interaction", action.TargetID)
			break
		}
		if actor.Location != target.Location {
			err = fmt.Errorf("interaction requires co-location at %s", actor.Location)
		}
		e.applyEnergyDelta(&event, action.ActorID, -1)
	case world.ActionTrade:
		actor, ok := e.World.GetAgent(action.ActorID)
		if !ok {
			err = fmt.Errorf("actor %s not found for trade", action.ActorID)
			break
		}
		if action.TargetID == "" {
			err = fmt.Errorf("trade requires target")
			break
		}
		if action.TargetID == action.ActorID {
			err = fmt.Errorf("trade requires another agent")
			break
		}
		target, ok := e.World.GetAgent(action.TargetID)
		if !ok {
			err = fmt.Errorf("target %s not found for trade", action.TargetID)
			break
		}
		if actor.Location != target.Location {
			err = fmt.Errorf("trade requires co-location at %s", actor.Location)
			break
		}
		if actor.Location != "loc_market" {
			err = fmt.Errorf("trade allowed only in market, current %s", actor.Location)
			break
		}
		err = e.transferCredits(actor, target, 1)
		if err == nil {
			event.Payload["credits_transferred"] = 1
			event.Payload["actor_credits"] = actor.Credits
			event.Payload["target_credits"] = target.Credits
		}
		e.applyEnergyDelta(&event, action.ActorID, -3)
	case world.ActionSpeak, world.ActionIdle:
		e.applyEnergyDelta(&event, action.ActorID, -1)
	case world.ActionRest:
		e.applyEnergyDelta(&event, action.ActorID, +10)
	default:
		err = fmt.Errorf("unsupported action type: %s", action.Type)
	}

	if err != nil {
		slog.Warn("action failed", "actor", action.ActorID, "error", err)
		event.Payload["error"] = err.Error()
		span.RecordError(err)
		span.SetStatus(codes.Error, "action failed")
	} else {
		slog.Info("action applied",
			"tick", e.World.Timestep,
			"actor", action.ActorID,
			"type", action.Type,
			"target", action.TargetID,
			"location", action.Location,
			"reason", action.Reason,
		)
	}

	event.Witnesses = witnesses(action, start, err != nil)

	e.World.AddEvent(event)
	e.Metrics.Events++
	if e.OnEvent != nil {
		e.OnEvent(event)
	}
	telemetry.RecordAction(ctx, string(action.Type), action.ActorID)
}

func (e *Engine) adjustEnergy(agentID string, delta int) {
	agent, _ := e.World.GetAgent(agentID)
	if agent == nil {
		return
	}
	agent.Energy += delta
	if agent.Energy > 100 {
		agent.Energy = 100
	}
	if agent.Energy < 0 {
		agent.Energy = 0
	}
}

func (e *Engine) applyEnergyDelta(event *world.Event, agentID string, delta int) {
	before := e.getEnergy(agentID)
	e.adjustEnergy(agentID, delta)
	after := e.getEnergy(agentID)
	event.Payload["energy_delta"] = delta
	event.Payload["energy_before"] = before
	event.Payload["energy_after"] = after
}

func (e *Engine) getEnergy(agentID string) int {
	agent, _ := e.World.GetAgent(agentID)
	if agent == nil {
		return 0
	}
	return agent.Energy
}

func (e *Engine) transferCredits(actor, target *world.AgentState, amount int) error {
	if amount <= 0 {
		return fmt.Errorf("trade amount must be positive")
	}
	if actor.Credits < amount {
		return fmt.Errorf("insufficient credits for trade: have %d need %d", actor.Credits, amount)
	}
	actor.Credits -= amount
	target.Credits += amount
	return nil
}
