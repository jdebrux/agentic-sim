package world

import "time"

// Event represents a structured occurrence within the world.
type Event struct {
	// Seq is the event's position in its run's history, starting at 1. It is
	// the only ordering key observers should rely on. The run manager assigns
	// it, so events in World.Events (what agents see) never carry one.
	Seq       int64          `json:"seq,omitempty"`
	ID        string         `json:"id"`
	WorldID   string         `json:"world_id"`
	Tick      int64          `json:"tick"`
	Timestamp time.Time      `json:"timestamp"`
	Type      string         `json:"type"`
	ActorID   string         `json:"actor_id"`
	TargetID  string         `json:"target_id,omitempty"`
	Payload   map[string]any `json:"payload,omitempty"`
	// Witnesses are the agents who may see the event. Observers see all events.
	Witnesses []string `json:"-"`
}
