package world

import "slices"

// WorldView is a read-only snapshot of the world for a specific agent.
// RecentEvents holds the latest events the agent witnessed, oldest first.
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

// DefaultMemoryEvents is how many witnessed events a view holds by default.
const DefaultMemoryEvents = 10

// public are the payload fields that others could see or hear. The rest, such
// as the actor's reason and energy, is private to the actor.
var public = []string{"message", "location", "credits_transferred"}

// NewWorldView builds a read-only view for the given agent. It holds the last
// memory events the agent witnessed, and always all of the last tick's.
func NewWorldView(w *World, agentID string, memory int) WorldView {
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

	// Events are in tick order, so the walk back can stop at the first one that
	// is both older than the last tick and more than the memory holds.
	witnessed := []Event{}
	for i := len(w.Events) - 1; i >= 0; i-- {
		event := w.Events[i]
		if event.Tick < w.Timestep-1 && len(witnessed) >= memory {
			break
		}
		if slices.Contains(event.Witnesses, agentID) {
			witnessed = append(witnessed, seenBy(event, agentID))
		}
	}
	slices.Reverse(witnessed)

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

// seenBy returns the event as the agent may know it. The payload of a recorded
// event MUST NOT change, so others get a copy.
func seenBy(event Event, agentID string) Event {
	if event.ActorID == agentID {
		return event
	}
	payload := map[string]any{}
	for _, key := range public {
		if value, ok := event.Payload[key]; ok && value != "" {
			payload[key] = value
		}
	}
	event.Payload = payload
	return event
}
