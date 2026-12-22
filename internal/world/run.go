package world

import (
	"cmp"
	"slices"
)

// Run lifecycle events bracket a run's history for observers. Like tick
// events they are never appended to World.Events, so agents don't see them.
const (
	EventTypeRunStart = "run_start"
	EventTypeRunEnd   = "run_end"
)

// Reasons carried by a run_end event.
const (
	RunEndCompleted = "completed"
	RunEndCancelled = "cancelled"
)

// AgentProfile describes an agent as it entered a run, including the static
// details AgentSnapshot omits.
type AgentProfile struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Location string   `json:"location"`
	Traits   Traits   `json:"traits"`
	Goals    []string `json:"goals"`
	Energy   int      `json:"energy"`
	Credits  int      `json:"credits"`
	// Connected is false if the agent couldn't be reached: it stays in the
	// world but never acts.
	Connected bool `json:"connected"`
	// Model is the caller's declared model name, if any.
	Model string `json:"model,omitempty"`
}

// Profiles deep-copies the world's agents, sorted by ID. connected lists the
// IDs of agents that have a live client, and models maps IDs to declared models.
func Profiles(w *World, connected map[string]bool, models map[string]string) []AgentProfile {
	out := make([]AgentProfile, 0, len(w.Agents))
	for _, a := range w.Agents {
		out = append(out, AgentProfile{
			ID:        a.ID,
			Name:      a.Name,
			Location:  a.Location,
			Traits:    a.Traits,
			Goals:     append([]string{}, a.Goals...),
			Energy:    a.Energy,
			Credits:   a.Credits,
			Connected: connected[a.ID],
			Model:     models[a.ID],
		})
	}
	slices.SortFunc(out, func(a, b AgentProfile) int { return cmp.Compare(a.ID, b.ID) })
	return out
}
