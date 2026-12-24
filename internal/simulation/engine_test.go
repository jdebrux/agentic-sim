package simulation

import (
	"context"
	"slices"
	"sync"
	"testing"
	"time"

	"github.com/jdebrux/agentic-sim/internal/telemetry"
	"github.com/jdebrux/agentic-sim/internal/world"
)

// mockAgent returns a predetermined action for testing the engine loop.
type mockAgent struct {
	id     string
	name   string
	action world.AgentAction
}

func (m mockAgent) GetID() string   { return m.id }
func (m mockAgent) GetName() string { return m.name }
func (m mockAgent) Decide(ctx context.Context, view world.WorldView) (world.AgentAction, error) {
	_ = ctx
	_ = view
	return m.action, nil
}

// slowAgent blocks for delay (or until ctx is cancelled, whichever comes
// first) before deciding, so tests can simulate a hung or slow external agent.
type slowAgent struct {
	id    string
	name  string
	delay time.Duration
}

func (s slowAgent) GetID() string   { return s.id }
func (s slowAgent) GetName() string { return s.name }
func (s slowAgent) Decide(ctx context.Context, view world.WorldView) (world.AgentAction, error) {
	select {
	case <-time.After(s.delay):
		return world.AgentAction{ActorID: s.id, Type: world.ActionSpeak, Message: "finally"}, nil
	case <-ctx.Done():
		return world.AgentAction{}, ctx.Err()
	}
}

// TestEngineHandleAction covers action application and event recording.
func TestEngineHandleAction(t *testing.T) {
	t.Run("applies move action", func(t *testing.T) {
		w := world.NewWorld()
		w.Locations["loc_target"] = world.Location{ID: "loc_target"}
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}

		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			Type:     world.ActionMove,
			Location: "loc_target",
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if got := w.Agents["agent-1"].Location; got != "loc_target" {
			t.Fatalf("expected agent location loc_target, got %s", got)
		}
		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		event := w.Events[0]
		if event.Type != string(action.Type) {
			t.Fatalf("expected event type %s, got %s", action.Type, event.Type)
		}
		if errVal, ok := event.Payload["error"]; ok && errVal != nil {
			t.Fatalf("expected no error in event payload, got %v", errVal)
		}
	})

	t.Run("records events even on failure", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			Type:     world.ActionMove,
			Location: "loc_missing",
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if got := w.Agents["agent-1"].Location; got != "loc_default" {
			t.Fatalf("expected agent location loc_default, got %s", got)
		}
		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		event := w.Events[0]
		if event.Type != string(action.Type) {
			t.Fatalf("expected event type %s, got %s", action.Type, event.Type)
		}
		errVal, ok := event.Payload["error"]
		if !ok || errVal == nil || errVal == "" {
			t.Fatalf("expected error in event payload, got %v", errVal)
		}
	})

	t.Run("records error for invalid interaction", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			Type:     world.ActionInteract,
			TargetID: "",
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		event := w.Events[0]
		errVal, ok := event.Payload["error"]
		if !ok || errVal == nil || errVal == "" {
			t.Fatalf("expected error in event payload for invalid interaction, got %v", errVal)
		}
	})

	t.Run("applies greet when co-located", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}
		w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "B", Location: "loc_default"}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			TargetID: "agent-2",
			Type:     world.ActionGreet,
			Message:  "hi",
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		if errVal, ok := w.Events[0].Payload["error"]; ok && errVal != nil {
			t.Fatalf("expected no error for valid greet, got %v", errVal)
		}
	})

	t.Run("interaction requires co-location", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}
		w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "B", Location: "loc_market"}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			TargetID: "agent-2",
			Type:     world.ActionInteract,
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		errVal, ok := w.Events[0].Payload["error"]
		if !ok || errVal == nil || errVal == "" {
			t.Fatalf("expected co-location error, got %v", errVal)
		}
	})

	t.Run("trade succeeds only in market with co-located target", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_market", Credits: 5}
		w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "B", Location: "loc_market", Credits: 2}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			TargetID: "agent-2",
			Type:     world.ActionTrade,
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		if errVal, ok := w.Events[0].Payload["error"]; ok && errVal != nil {
			t.Fatalf("expected no error for valid trade, got %v", errVal)
		}
		if w.Agents["agent-1"].Credits != 4 || w.Agents["agent-2"].Credits != 3 {
			t.Fatalf("expected credits transfer 1: got %d and %d", w.Agents["agent-1"].Credits, w.Agents["agent-2"].Credits)
		}
	})

	t.Run("trade fails outside market", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default", Credits: 5}
		w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "B", Location: "loc_default", Credits: 2}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			TargetID: "agent-2",
			Type:     world.ActionTrade,
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		errVal, ok := w.Events[0].Payload["error"]
		if !ok || errVal == nil || errVal == "" {
			t.Fatalf("expected trade error outside market, got %v", errVal)
		}
		if w.Agents["agent-1"].Credits != 5 || w.Agents["agent-2"].Credits != 2 {
			t.Fatalf("expected no credit change on failed trade, got %d and %d", w.Agents["agent-1"].Credits, w.Agents["agent-2"].Credits)
		}
	})

	t.Run("trade fails with insufficient credits", func(t *testing.T) {
		w := world.NewWorld()
		w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_market", Credits: 0}
		w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "B", Location: "loc_market", Credits: 5}
		engine := &Engine{World: w}
		action := world.AgentAction{
			ActorID:  "agent-1",
			TargetID: "agent-2",
			Type:     world.ActionTrade,
		}

		engine.handleAction(context.Background(), action, engine.locations())

		if len(w.Events) != 1 {
			t.Fatalf("expected 1 event, got %d", len(w.Events))
		}
		errVal, ok := w.Events[0].Payload["error"]
		if !ok || errVal == nil || errVal == "" {
			t.Fatalf("expected trade error for insufficient credits, got %v", errVal)
		}
		if w.Agents["agent-1"].Credits != 0 || w.Agents["agent-2"].Credits != 5 {
			t.Fatalf("expected no credit change on failed trade, got %d and %d", w.Agents["agent-1"].Credits, w.Agents["agent-2"].Credits)
		}
	})
}

// TestEngineRunCoversLoop verifies ticks advance and actions are processed.
func TestEngineRunCoversLoop(t *testing.T) {
	w := world.NewWorld()
	w.Locations["loc_target"] = world.Location{ID: "loc_target"}

	moveAgent := mockAgent{
		id:   "agent-1",
		name: "Mover",
		action: world.AgentAction{
			ActorID:  "agent-1",
			Type:     world.ActionMove,
			Location: "loc_target",
		},
	}
	speakAgent := mockAgent{
		id:   "agent-2",
		name: "Speaker",
		action: world.AgentAction{
			ActorID: "agent-2",
			Type:    world.ActionSpeak,
			Message: "hello",
		},
	}

	w.Agents[moveAgent.id] = &world.AgentState{ID: moveAgent.id, Name: moveAgent.name, Location: "loc_default"}
	w.Agents[speakAgent.id] = &world.AgentState{ID: speakAgent.id, Name: speakAgent.name, Location: "loc_default"}

	engine := &Engine{
		World:   w,
		Clients: []AgentClient{moveAgent, speakAgent},
		Tick:    5 * time.Millisecond,
	}

	engine.Run(context.Background(), 12*time.Millisecond)

	if w.Timestep == 0 {
		t.Fatalf("expected timestep to advance, got %d", w.Timestep)
	}
	if len(w.Events) < 2 {
		t.Fatalf("expected at least one event per agent, got %d", len(w.Events))
	}
	if got := w.Agents[moveAgent.id].Location; got != "loc_target" {
		t.Fatalf("expected mover to reach loc_target, got %s", got)
	}
}

// TestEngineRunEmitsTickSnapshots verifies Run publishes a world.EventTypeTick
// snapshot event before the loop starts and after every tick, that those
// events reflect state changes made during the tick, and that they never
// leak into World.Events (which feeds agents' WorldView.RecentEvents).
func TestEngineRunEmitsTickSnapshots(t *testing.T) {
	w := world.NewWorld()
	w.Locations["loc_target"] = world.Location{ID: "loc_target"}
	w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "Mover", Location: "loc_default"}

	moveAgent := mockAgent{
		id:   "agent-1",
		name: "Mover",
		action: world.AgentAction{
			ActorID:  "agent-1",
			Type:     world.ActionMove,
			Location: "loc_target",
		},
	}

	var mu sync.Mutex
	var events []world.Event
	engine := &Engine{
		World:   w,
		Clients: []AgentClient{moveAgent},
		Tick:    5 * time.Millisecond,
		OnEvent: func(evt world.Event) {
			mu.Lock()
			defer mu.Unlock()
			events = append(events, evt)
		},
	}

	engine.Run(context.Background(), 12*time.Millisecond)

	mu.Lock()
	defer mu.Unlock()

	if len(events) == 0 {
		t.Fatalf("expected at least the initial snapshot event")
	}
	if events[0].Type != world.EventTypeTick {
		t.Fatalf("expected first event to be a tick snapshot, got %s", events[0].Type)
	}
	initialSnap, ok := events[0].Payload["snapshot"].(world.WorldSnapshot)
	if !ok {
		t.Fatalf("expected snapshot payload, got %+v", events[0].Payload)
	}
	if initialSnap.Timestep != 0 {
		t.Fatalf("expected initial snapshot at timestep 0, got %d", initialSnap.Timestep)
	}

	var lastSnap *world.WorldSnapshot
	for _, evt := range events {
		if evt.Type != world.EventTypeTick {
			continue
		}
		snap, ok := evt.Payload["snapshot"].(world.WorldSnapshot)
		if !ok {
			t.Fatalf("expected snapshot payload on tick event, got %+v", evt.Payload)
		}
		s := snap
		lastSnap = &s
	}
	if lastSnap == nil {
		t.Fatalf("expected at least one tick snapshot after the initial one")
	}
	if len(lastSnap.Agents) != 1 || lastSnap.Agents[0].Location != "loc_target" {
		t.Fatalf("expected latest snapshot to show mover at loc_target, got %+v", lastSnap.Agents)
	}

	for _, evt := range w.Events {
		if evt.Type == world.EventTypeTick {
			t.Fatalf("expected no tick events in World.Events (would pollute agent WorldViews), found %+v", evt)
		}
	}
}

// runIDCapturingAgent records the run_id visible in its ctx when Decide is
// called, proving run_id propagates all the way to the agent client (and,
// transitively, into the A2A client's telemetry calls, which read it off
// the same ctx via telemetry.RunIDFromContext).
type runIDCapturingAgent struct {
	id, name string
	mu       *sync.Mutex
	captured *string
}

func (a runIDCapturingAgent) GetID() string   { return a.id }
func (a runIDCapturingAgent) GetName() string { return a.name }
func (a runIDCapturingAgent) Decide(ctx context.Context, view world.WorldView) (world.AgentAction, error) {
	_ = view
	a.mu.Lock()
	*a.captured = telemetry.RunIDFromContext(ctx)
	a.mu.Unlock()
	return world.AgentAction{ActorID: a.id, Type: world.ActionIdle}, nil
}

// TestEngineRunPropagatesRunID verifies Engine.RunID reaches agent clients'
// Decide calls via context, which is how the A2A client's telemetry helpers
// (which have no other access to the engine) get tagged with run_id.
func TestEngineRunPropagatesRunID(t *testing.T) {
	w := world.NewWorld()
	w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}

	var mu sync.Mutex
	var captured string
	agent := runIDCapturingAgent{id: "agent-1", name: "A", mu: &mu, captured: &captured}

	engine := &Engine{
		World:   w,
		Clients: []AgentClient{agent},
		Tick:    5 * time.Millisecond,
		RunID:   "run-xyz",
	}

	engine.Run(context.Background(), 8*time.Millisecond)

	mu.Lock()
	defer mu.Unlock()
	if captured != "run-xyz" {
		t.Fatalf("expected run_id run-xyz to propagate to Decide's context, got %q", captured)
	}
}

// TestEngineDecideActionsTimesOutSlowAgent verifies a hung agent degrades to
// idle instead of blocking the tick, and doesn't affect other agents' actions.
func TestEngineDecideActionsTimesOutSlowAgent(t *testing.T) {
	w := world.NewWorld()
	w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "Slow", Location: "loc_default"}
	w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "Fast", Location: "loc_default"}

	slow := slowAgent{id: "agent-1", name: "Slow", delay: time.Hour}
	fast := mockAgent{
		id:   "agent-2",
		name: "Fast",
		action: world.AgentAction{
			ActorID: "agent-2",
			Type:    world.ActionSpeak,
			Message: "hi",
		},
	}

	engine := &Engine{
		World:           w,
		Clients:         []AgentClient{slow, fast},
		Tick:            time.Second,
		DecisionTimeout: 20 * time.Millisecond,
	}

	start := time.Now()
	actions := engine.decideActions(context.Background())
	elapsed := time.Since(start)

	if elapsed > 500*time.Millisecond {
		t.Fatalf("expected decideActions to bound the slow agent's delay, took %s", elapsed)
	}
	if actions[0].Type != world.ActionIdle {
		t.Fatalf("expected slow agent to degrade to idle, got %s", actions[0].Type)
	}
	if actions[0].Reason != "decision timed out" {
		t.Fatalf("expected timeout reason, got %q", actions[0].Reason)
	}
	if actions[1].Type != world.ActionSpeak {
		t.Fatalf("expected fast agent's action to be unaffected, got %s", actions[1].Type)
	}
}

// TestEngineDecideActionsRunsInParallel verifies agents are asked to decide
// concurrently rather than one after another.
func TestEngineDecideActionsRunsInParallel(t *testing.T) {
	w := world.NewWorld()
	w.Agents["agent-1"] = &world.AgentState{ID: "agent-1", Name: "A", Location: "loc_default"}
	w.Agents["agent-2"] = &world.AgentState{ID: "agent-2", Name: "B", Location: "loc_default"}

	delay := 60 * time.Millisecond
	a1 := slowAgent{id: "agent-1", name: "A", delay: delay}
	a2 := slowAgent{id: "agent-2", name: "B", delay: delay}

	engine := &Engine{
		World:           w,
		Clients:         []AgentClient{a1, a2},
		Tick:            time.Second,
		DecisionTimeout: time.Second,
	}

	start := time.Now()
	actions := engine.decideActions(context.Background())
	elapsed := time.Since(start)

	if elapsed > 150*time.Millisecond {
		t.Fatalf("expected concurrent decisions to take ~%s, took %s (looks sequential)", delay, elapsed)
	}
	for _, a := range actions {
		if a.Type != world.ActionSpeak {
			t.Fatalf("expected speak action from slow agent, got %s", a.Type)
		}
	}
}

func TestEngineApplyActionsHearing(t *testing.T) {
	engine := NewEngineWithConfig(EngineConfig{Agents: []AgentRegistration{
		{ID: "leaver", Location: "loc_park", Energy: 100},
		{ID: "greeter", Location: "loc_park", Energy: 100},
		{ID: "far", Location: "loc_market", Energy: 100},
		{ID: "host", Location: "loc_default", Energy: 100},
	}})

	// The move comes first in client order, and MUST still not spoil the greeting.
	engine.applyActions(context.Background(), []world.AgentAction{
		{ActorID: "leaver", Type: world.ActionMove, Location: "loc_default"},
		{ActorID: "greeter", Type: world.ActionGreet, TargetID: "leaver", Message: "bye"},
		{ActorID: "far", Type: world.ActionGreet, TargetID: "greeter", Message: "hello?"},
	})
	engine.World.Advance(context.Background())

	heard := func(id string) []string {
		got := []string{}
		for _, event := range world.NewWorldView(engine.World, id, engine.MemoryEvents).RecentEvents {
			got = append(got, event.ActorID+" "+event.Type)
		}
		return got
	}
	for id, want := range map[string][]string{
		"leaver":  {"greeter greet", "leaver move"},
		"greeter": {"greeter greet", "leaver move"},
		// A failed greeting reaches nobody but the one who tried it.
		"far": {"far greet"},
		// Arrivals are seen where they end.
		"host": {"leaver move"},
	} {
		if got := heard(id); !slices.Equal(got, want) {
			t.Errorf("%s: expected %v, got %v", id, want, got)
		}
	}
	for _, event := range engine.World.Events {
		if event.ActorID == "greeter" && event.Payload["error"] != nil {
			t.Errorf("expected the greeting to land, got %v", event.Payload["error"])
		}
	}
}

func TestMemoryAndWorldIDPerRun(t *testing.T) {
	none := 0
	if got := NewEngine().MemoryEvents; got != world.DefaultMemoryEvents {
		t.Fatalf("expected default memory, got %d", got)
	}
	engine := NewEngineWithConfig(EngineConfig{Tick: time.Millisecond, MemoryEvents: &none})
	engine.RunID = "abc"

	engine.Run(context.Background(), 5*time.Millisecond)

	if engine.MemoryEvents != 0 || engine.World.ID != "world-abc" {
		t.Fatalf("expected no memory and world-abc, got %d and %s", engine.MemoryEvents, engine.World.ID)
	}
}

func TestAgentsCannotTargetThemselves(t *testing.T) {
	engine := NewEngine()
	for _, kind := range []world.ActionType{world.ActionGreet, world.ActionInteract, world.ActionTrade} {
		engine.handleAction(context.Background(),
			world.AgentAction{ActorID: "agent-alice", TargetID: "agent-alice", Type: kind}, engine.locations())

		event := engine.World.Events[len(engine.World.Events)-1]
		if event.Payload["error"] == nil {
			t.Fatalf("expected %s at oneself to fail", kind)
		}
	}
	if alice := engine.World.Agents["agent-alice"]; alice.Energy != 100 || alice.Credits != 10 {
		t.Fatalf("expected nothing to change, got %d energy and %d credits", alice.Energy, alice.Credits)
	}
}
