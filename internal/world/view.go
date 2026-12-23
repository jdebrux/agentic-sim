package world

import "slices"

// WorldView is a read-only snapshot of the world for a specific agent.
// RecentEvents holds what the agent witnessed in the last tick.
// It is shaped to be easily serialized for ADK context building.
type WorldView struct {
	WorldID      string       `json:"world_id"`
	Tick         int64        `json:"tick"`
	Self         AgentState   `json:"self"`
	OtherAgents  []AgentState `json:"other_agents"`
	Locations    []Location   `json:"locations"`
	RecentEvents []Event      `json:"recent_events"`
	AtMarket     bool         `json:"at_market"`
}

// NewWorldView builds a read-only view for the given agent.
func NewWorldView(w *World, agentID string) WorldView {
	self := AgentState{}
	others := make([]AgentState, 0, len(w.Agents))

	for _, a := range w.Agents {
		if a.ID == agentID {
			self = *a
			continue
		}
		others = append(others, *a)
	}

	locations := make([]Location, 0, len(w.Locations))
	for _, loc := range w.Locations {
		locations = append(locations, loc)
	}

	// Events are in tick order, so the last tick's are at the end.
	first := len(w.Events)
	for first > 0 && w.Events[first-1].Tick >= w.Timestep-1 {
		first--
	}
	witnessed := []Event{}
	for _, event := range w.Events[first:] {
		if slices.Contains(event.Witnesses, agentID) {
			witnessed = append(witnessed, event)
		}
	}

	return WorldView{
		WorldID:      w.ID,
		Tick:         w.Timestep,
		Self:         self,
		OtherAgents:  others,
		Locations:    locations,
		RecentEvents: witnessed,
		AtMarket:     self.Location == "loc_market",
	}
}
