package goagent

import (
	"strings"
	"testing"

	"github.com/jdebrux/agentic-sim/internal/world"
)

func TestDecide(t *testing.T) {
	tests := []struct {
		name       string
		view       world.WorldView
		wantType   world.ActionType
		wantTarget string
	}{
		{
			name: "not at market moves to market",
			view: world.WorldView{
				Self: world.AgentState{ID: "a", Location: "loc_default"},
			},
			wantType: world.ActionMove,
		},
		{
			name: "at market alone rests",
			view: world.WorldView{
				Self: world.AgentState{ID: "a", Location: "loc_market"},
			},
			wantType: world.ActionRest,
		},
		{
			name: "at market with another agent trades",
			view: world.WorldView{
				Self: world.AgentState{ID: "a", Location: "loc_market"},
				OtherAgents: []world.AgentState{
					{ID: "b", Location: "loc_park"},
					{ID: "c", Location: "loc_market"},
				},
			},
			wantType:   world.ActionTrade,
			wantTarget: "c",
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			action := Decide(tt.view)
			if action.Type != tt.wantType {
				t.Fatalf("expected action %s, got %s", tt.wantType, action.Type)
			}
			if action.Type == world.ActionMove && action.Location != marketLocation {
				t.Fatalf("expected move to %s, got %s", marketLocation, action.Location)
			}
			if tt.wantTarget != "" && action.TargetID != tt.wantTarget {
				t.Fatalf("expected target %s, got %s", tt.wantTarget, action.TargetID)
			}
		})
	}
}

func TestWander(t *testing.T) {
	locations := []world.Location{{ID: "loc_park"}, {ID: "loc_default"}, {ID: "loc_market"}}
	location := "loc_default"
	visited := map[string]bool{}

	for tick := range int64(9) {
		action := Wander(world.WorldView{
			Tick:      tick,
			Self:      world.AgentState{ID: "a", Location: location},
			Locations: locations,
		})
		if action.Type == world.ActionMove {
			location = action.Location
			visited[location] = true
		}
	}

	if len(visited) != len(locations) {
		t.Fatalf("expected a visit to every location, got %v", visited)
	}
}

func TestChatty(t *testing.T) {
	greetings := 0
	for tick := range int64(12) {
		action := Chatty(world.WorldView{
			Tick: tick,
			Self: world.AgentState{ID: "a", Location: "loc_park"},
			OtherAgents: []world.AgentState{
				{ID: "b", Name: "Bea", Location: "loc_market"},
				{ID: "c", Name: "Cy", Location: "loc_park"},
			},
		})
		if action.Type != world.ActionGreet {
			continue
		}
		greetings++
		if action.TargetID != "c" || !strings.Contains(action.Message, "Cy") {
			t.Fatalf("expected a greeting to c by name, got %+v", action)
		}
	}
	if greetings == 0 {
		t.Fatal("expected a greeting")
	}
}
