package api_test

import (
	"encoding/json"
	"flag"
	"fmt"
	"net/http"
	"os"
	"slices"
	"strings"
	"testing"
	"time"
)

// The viewer's tests replay this recording of a real go-agent run, so it is
// the contract between the two. Regenerate it after changing event shapes:
//
//	go test ./internal/api -run TestEventContract -update
const contractFixture = "../../web/viewer/src/api/__fixtures__/go-agent-run.json"

var update = flag.Bool("update", false, "rewrite the viewer's event fixture")

// TestEventContract records a live run and checks every event type in the
// fixture still has exactly the same fields and JSON types. Values, ordering
// and tick counts vary between runs and aren't compared.
func TestEventContract(t *testing.T) {
	simURL := startSimserver(t)
	body, err := json.Marshal(simulateRequestBody{
		DurationMs: 650,
		TickMs:     100,
		Agents: []agentBody{
			{ID: "a", Name: "A", Location: "loc_default", Energy: 100, Credits: 10, AgentCardURL: startAgentServer(t), Model: "anthropic/claude"},
			{ID: "b", Name: "B", Location: "loc_default", Energy: 100, Credits: 10, AgentCardURL: startAgentServer(t), Model: "openai/gpt"},
		},
	})
	if err != nil {
		t.Fatalf("marshal request: %v", err)
	}

	client := &http.Client{Timeout: 5 * time.Second}
	resp, err := client.Post(simURL+"/simulate", "application/json", strings.NewReader(string(body)))
	if err != nil {
		t.Fatalf("POST /simulate: %v", err)
	}
	defer resp.Body.Close()
	var run simulateResponseBody
	if err := json.NewDecoder(resp.Body).Decode(&run); err != nil {
		t.Fatalf("decode: %v", err)
	}

	stream, err := client.Get(simURL + "/simulate/" + run.ID + "/stream")
	if err != nil {
		t.Fatalf("GET stream: %v", err)
	}
	defer stream.Body.Close()
	live, err := json.MarshalIndent(readSSEEvents(t, stream.Body), "", "  ")
	if err != nil {
		t.Fatalf("marshal events: %v", err)
	}

	if *update {
		if err := os.WriteFile(contractFixture, append(live, '\n'), 0o644); err != nil {
			t.Fatalf("write fixture: %v", err)
		}
	}
	recorded, err := os.ReadFile(contractFixture)
	if err != nil {
		t.Fatalf("read fixture (create it with -update): %v", err)
	}

	got := eventShapes(t, live)
	for eventType, want := range eventShapes(t, recorded) {
		if !slices.Equal(got[eventType], want) {
			t.Errorf("%s events changed shape; update the viewer, then rerun with -update\n got: %v\nwant: %v",
				eventType, got[eventType], want)
		}
	}
}

// eventShapes maps each event type to the sorted set of "path:jsontype"
// pairs seen across all events of that type.
func eventShapes(t *testing.T, data []byte) map[string][]string {
	t.Helper()
	var events []map[string]any
	if err := json.Unmarshal(data, &events); err != nil {
		t.Fatalf("unmarshal events: %v", err)
	}
	shapes := map[string][]string{}
	for _, evt := range events {
		eventType, _ := evt["type"].(string)
		walkShape("", evt, func(entry string) {
			if i, found := slices.BinarySearch(shapes[eventType], entry); !found {
				shapes[eventType] = slices.Insert(shapes[eventType], i, entry)
			}
		})
	}
	return shapes
}

func walkShape(path string, value any, add func(string)) {
	switch v := value.(type) {
	case map[string]any:
		add(path + ":object")
		for key, child := range v {
			walkShape(path+"."+key, child, add)
		}
	case []any:
		add(path + ":array")
		for _, child := range v {
			walkShape(path+"[]", child, add)
		}
	default:
		add(fmt.Sprintf("%s:%T", path, v))
	}
}
