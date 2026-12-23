package world

import (
	"fmt"
	"testing"
)

// TestNewWorldView validates snapshot contents for self, others, locations, and recent events.
func TestNewWorldView(t *testing.T) {
	t.Run("includes self and other agents", func(t *testing.T) {
		w := NewWorld()
		w.Timestep = 3
		addAgent(t, w, "agent-1", "loc_default")
		addAgent(t, w, "agent-2", "loc_default")
		addEvent(t, w, Event{ID: "evt-1", Tick: 2, ActorID: "agent-1", Witnesses: []string{"agent-1"}})
		addEvent(t, w, Event{ID: "evt-2", Tick: 2, ActorID: "agent-2", Witnesses: []string{"agent-1", "agent-2"}})

		view := NewWorldView(w, "agent-1", 0)

		if view.WorldID != w.ID {
			t.Fatalf("expected WorldID %s, got %s", w.ID, view.WorldID)
		}
		if view.Tick != w.Timestep {
			t.Fatalf("expected Tick %d, got %d", w.Timestep, view.Tick)
		}
		if view.Self.ID != "agent-1" {
			t.Fatalf("expected self ID agent-1, got %s", view.Self.ID)
		}
		if len(view.OtherAgents) != 1 || view.OtherAgents[0].ID != "agent-2" {
			t.Fatalf("expected one other agent agent-2, got %+v", view.OtherAgents)
		}
		if !hasLocation(view.Locations, "loc_default") {
			t.Fatalf("expected locations to include loc_default, got %+v", view.Locations)
		}
		if len(view.RecentEvents) != 2 || view.RecentEvents[1].ID != "evt-2" {
			t.Fatalf("expected two events ending with evt-2, got %+v", view.RecentEvents)
		}
	})

	t.Run("holds only what the agent witnessed in the last tick", func(t *testing.T) {
		w := NewWorld()
		w.Timestep = 5
		addEvent(t, w, Event{ID: "old", Tick: 3, Witnesses: []string{"a"}})
		addEvent(t, w, Event{ID: "elsewhere", Tick: 4, Witnesses: []string{"b"}})
		for i := range 20 {
			addEvent(t, w, Event{ID: fmt.Sprint(i), Tick: 4, Witnesses: []string{"a", "b"}})
		}

		events := NewWorldView(w, "a", 0).RecentEvents

		if len(events) != 20 || events[0].ID != "0" || events[19].ID != "19" {
			t.Fatalf("expected all 20 witnessed events in order, got %+v", events)
		}
	})

	t.Run("fills memory with older witnessed events", func(t *testing.T) {
		w := NewWorld()
		w.Timestep = 9
		for i := range 6 {
			addEvent(t, w, Event{ID: fmt.Sprint(i), Tick: int64(i), Witnesses: []string{"a"}})
			addEvent(t, w, Event{ID: "unseen", Tick: int64(i), Witnesses: []string{"b"}})
		}

		events := NewWorldView(w, "a", 3).RecentEvents

		if len(events) != 3 || events[0].ID != "3" || events[2].ID != "5" {
			t.Fatalf("expected the last three witnessed events, oldest first, got %+v", events)
		}
	})

	t.Run("keeps an actor's private fields from others", func(t *testing.T) {
		w := NewWorld()
		w.Timestep = 1
		addEvent(t, w, Event{ID: "evt", ActorID: "a", Witnesses: []string{"a", "b"}, Payload: map[string]any{
			"message": "hi", "location": "", "reason": "secret", "energy_after": 4,
		}})

		seen := NewWorldView(w, "b", 0).RecentEvents[0].Payload
		own := NewWorldView(w, "a", 0).RecentEvents[0].Payload

		if len(seen) != 1 || seen["message"] != "hi" {
			t.Fatalf("expected only the message, got %+v", seen)
		}
		if own["reason"] != "secret" || w.Events[0].Payload["reason"] != "secret" {
			t.Fatalf("expected the actor and the record to keep the reason, got %+v", own)
		}
	})

	t.Run("handles missing agent gracefully", func(t *testing.T) {
		w := NewWorld()
		addAgent(t, w, "agent-present", "loc_default")

		view := NewWorldView(w, "agent-missing", 0)

		if view.Self.ID != "" {
			t.Fatalf("expected zero-value Self when agent missing, got %s", view.Self.ID)
		}
		if len(view.OtherAgents) != 1 || view.OtherAgents[0].ID != "agent-present" {
			t.Fatalf("expected other agents to include agent-present, got %+v", view.OtherAgents)
		}
	})
}
