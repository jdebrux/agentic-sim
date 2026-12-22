package simulation

import (
	"context"
	"testing"
	"time"

	"github.com/jdebrux/agentic-sim/internal/world"
)

// TestRunRecordPubSub covers the low-level event history + fan-out
// primitives the Manager uses to back the SSE stream and events endpoints.
func TestRunRecordPubSub(t *testing.T) {
	rec := &runRecord{id: "run-1"}

	backlog, live, unsubscribe := rec.subscribe()
	defer unsubscribe()
	if len(backlog) != 0 {
		t.Fatalf("expected empty backlog before any events, got %d", len(backlog))
	}

	evt := world.Event{ID: "evt-1", Type: "speak", ActorID: "agent-1"}
	rec.addEvent(evt)

	select {
	case got := <-live:
		if got.ID != evt.ID {
			t.Fatalf("expected event %s, got %s", evt.ID, got.ID)
		}
	case <-time.After(time.Second):
		t.Fatalf("timed out waiting for live event")
	}

	if history := rec.eventsSnapshot(); len(history) != 1 || history[0].ID != evt.ID {
		t.Fatalf("expected history to contain the recorded event, got %+v", history)
	}

	rec.closeSubs()
	if _, ok := <-live; ok {
		t.Fatalf("expected live channel to be closed after closeSubs")
	}

	// Subscribing after the run has finished should hand back an
	// already-closed channel rather than hanging.
	lateBacklog, lateCh, lateUnsub := rec.subscribe()
	defer lateUnsub()
	if len(lateBacklog) != 1 {
		t.Fatalf("expected late subscriber to see prior history, got %d", len(lateBacklog))
	}
	if _, ok := <-lateCh; ok {
		t.Fatalf("expected late subscriber channel to already be closed")
	}
}

// TestManagerSubscribeAndEvents verifies the Manager wires a run's events
// through to Events() and Subscribe(), and closes the live channel once the
// run completes. An agent-less run still ticks, so it emits tick snapshot
// events (but no action events) — the backlog may already contain the
// initial snapshot by the time Subscribe runs.
func TestManagerSubscribeAndEvents(t *testing.T) {
	factory := func(cfg EngineConfig) *Engine {
		return &Engine{World: world.NewWorld(), Tick: cfg.Tick}
	}
	m := NewInMemoryManager(factory)

	id, err := m.Start(context.Background(), EngineConfig{Tick: 2 * time.Millisecond}, 10*time.Millisecond)
	if err != nil {
		t.Fatalf("unexpected error starting run: %v", err)
	}

	backlog, live, unsubscribe, ok := m.Subscribe(id)
	if !ok {
		t.Fatalf("expected subscribe to find run %s", id)
	}
	defer unsubscribe()

	seen := backlog
drain:
	for {
		select {
		case evt, ok := <-live:
			if !ok {
				break drain
			}
			seen = append(seen, evt)
		case <-time.After(2 * time.Second):
			t.Fatalf("timed out waiting for run to complete and close the channel")
		}
	}

	// An agent-less run is just its lifecycle events around tick snapshots.
	if len(seen) < 3 {
		t.Fatalf("expected run_start, ticks and run_end, got %+v", seen)
	}
	for i, evt := range seen {
		want := world.EventTypeTick
		switch i {
		case 0:
			want = world.EventTypeRunStart
		case len(seen) - 1:
			want = world.EventTypeRunEnd
		}
		if evt.Type != want || evt.Seq != int64(i+1) {
			t.Fatalf("event %d: expected %s with seq %d, got %s with seq %d", i, want, i+1, evt.Type, evt.Seq)
		}
	}
	if reason := seen[len(seen)-1].Payload["reason"]; reason != world.RunEndCompleted {
		t.Fatalf("expected a completed run, got reason %v", reason)
	}

	events, ok := m.Events(id)
	if !ok {
		t.Fatalf("expected event history to be present for completed run %s", id)
	}
	if len(events) == 0 {
		t.Fatalf("expected recorded event history to be non-empty")
	}
}

// TestManagerWorldSnapshotAndList verifies WorldSnapshot returns the latest
// world state for a run, and List reports every known run's status.
func TestManagerWorldSnapshotAndList(t *testing.T) {
	factory := func(cfg EngineConfig) *Engine {
		return &Engine{World: world.NewWorld(), Tick: cfg.Tick}
	}
	m := NewInMemoryManager(factory)

	id, err := m.Start(context.Background(), EngineConfig{Tick: 2 * time.Millisecond}, 200*time.Millisecond)
	if err != nil {
		t.Fatalf("unexpected error starting run: %v", err)
	}

	deadline := time.Now().Add(2 * time.Second)
	var snap world.WorldSnapshot
	for {
		var ok bool
		snap, ok = m.WorldSnapshot(id)
		if ok {
			break
		}
		if time.Now().After(deadline) {
			t.Fatalf("timed out waiting for a world snapshot")
		}
		time.Sleep(time.Millisecond)
	}
	if len(snap.Locations) != 3 {
		t.Fatalf("expected 3 default locations in snapshot, got %d", len(snap.Locations))
	}

	if _, ok := m.WorldSnapshot("missing"); ok {
		t.Fatalf("expected WorldSnapshot to report not found for unknown id")
	}

	runs := m.List()
	found := false
	for _, rs := range runs {
		if rs.ID == id {
			found = true
		}
	}
	if !found {
		t.Fatalf("expected List to include run %s, got %+v", id, runs)
	}

	if ok := m.Delete(id); !ok {
		t.Fatalf("expected delete to find run %s", id)
	}
	for _, rs := range m.List() {
		if rs.ID == id {
			t.Fatalf("expected run %s to be absent from List after Delete", id)
		}
	}
}

// TestManagerSubscribeUnknownRun verifies Subscribe/Events report ok=false
// for an id that was never started.
func TestManagerSubscribeUnknownRun(t *testing.T) {
	m := NewInMemoryManager(func(cfg EngineConfig) *Engine { return &Engine{World: world.NewWorld()} })

	if _, _, _, ok := m.Subscribe("missing"); ok {
		t.Fatalf("expected Subscribe to report not found")
	}
	if _, ok := m.Events("missing"); ok {
		t.Fatalf("expected Events to report not found")
	}
}

// TestManagerDeleteCancelsRunningEngine verifies Delete both forgets the run
// immediately and cancels its context, so the engine's goroutine stops well
// before its full requested duration would otherwise elapse.
func TestManagerDeleteCancelsRunningEngine(t *testing.T) {
	factory := func(cfg EngineConfig) *Engine {
		return &Engine{World: world.NewWorld(), Tick: cfg.Tick}
	}
	m := NewInMemoryManager(factory)

	id, err := m.Start(context.Background(), EngineConfig{Tick: 2 * time.Millisecond}, 5*time.Second)
	if err != nil {
		t.Fatalf("unexpected error starting run: %v", err)
	}
	if _, ok := m.Status(id); !ok {
		t.Fatalf("expected run %s to be tracked immediately after Start", id)
	}

	if ok := m.Delete(id); !ok {
		t.Fatalf("expected delete to find run %s", id)
	}
	if _, ok := m.Status(id); ok {
		t.Fatalf("expected run %s to be forgotten after delete", id)
	}

	// The run's 5s duration would make Shutdown block for that long if
	// cancellation didn't take effect; a short timeout here proves it did.
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 500*time.Millisecond)
	defer cancel()
	if err := m.Shutdown(shutdownCtx); err != nil {
		t.Fatalf("expected deleted run's engine to stop promptly, got: %v", err)
	}
}

// TestManagerDeleteUnknownRun verifies Delete reports false for an id that
// was never started.
func TestManagerDeleteUnknownRun(t *testing.T) {
	m := NewInMemoryManager(func(cfg EngineConfig) *Engine { return &Engine{World: world.NewWorld()} })

	if ok := m.Delete("missing"); ok {
		t.Fatalf("expected delete to report not found")
	}
}

// TestManagerShutdownDrainsCompletedRuns verifies Shutdown returns nil once a
// naturally-completing run finishes, without needing Delete or a timeout.
func TestManagerShutdownDrainsCompletedRuns(t *testing.T) {
	factory := func(cfg EngineConfig) *Engine {
		return &Engine{World: world.NewWorld(), Tick: cfg.Tick}
	}
	m := NewInMemoryManager(factory)

	if _, err := m.Start(context.Background(), EngineConfig{Tick: 2 * time.Millisecond}, 10*time.Millisecond); err != nil {
		t.Fatalf("unexpected error starting run: %v", err)
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if err := m.Shutdown(shutdownCtx); err != nil {
		t.Fatalf("expected short-lived run to drain naturally, got: %v", err)
	}
}

// TestManagerShutdownTimesOutOnLongRun verifies Shutdown reports the
// context's error if a run outlives the caller's patience.
func TestManagerShutdownTimesOutOnLongRun(t *testing.T) {
	factory := func(cfg EngineConfig) *Engine {
		return &Engine{World: world.NewWorld(), Tick: cfg.Tick}
	}
	m := NewInMemoryManager(factory)

	if _, err := m.Start(context.Background(), EngineConfig{Tick: 2 * time.Millisecond}, 5*time.Second); err != nil {
		t.Fatalf("unexpected error starting run: %v", err)
	}

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if err := m.Shutdown(shutdownCtx); err == nil {
		t.Fatalf("expected Shutdown to time out waiting for a 5s run")
	}
}

// TestRunRecordSequencesAndDisconnectsSlowSubscribers verifies events are
// numbered from 1, and that a subscriber that stops reading is closed rather
// than left with a silent gap in the middle of its stream.
func TestRunRecordSequencesAndDisconnectsSlowSubscribers(t *testing.T) {
	rec := &runRecord{id: "r"}
	_, live, unsubscribe := rec.subscribe()
	defer unsubscribe()

	for range subscriberBuffer + 5 {
		rec.addEvent(world.Event{Type: world.EventTypeTick})
	}

	var want int64 = 1
	for evt := range live { // terminates only if the channel was closed
		if evt.Seq != want {
			t.Fatalf("expected seq %d, got %d", want, evt.Seq)
		}
		want++
	}
	if want != subscriberBuffer+1 {
		t.Fatalf("expected an unbroken prefix of %d events, got %d", subscriberBuffer, want-1)
	}
	if history := rec.eventsSnapshot(); len(history) != subscriberBuffer+5 {
		t.Fatalf("expected full history to be kept, got %d", len(history))
	}
}

// TestManagerDeleteEndsRunAsCancelled verifies subscribers to a deleted run
// are told why it ended.
func TestManagerDeleteEndsRunAsCancelled(t *testing.T) {
	m := NewInMemoryManager(func(cfg EngineConfig) *Engine {
		return &Engine{World: world.NewWorld(), Tick: cfg.Tick}
	})
	id, err := m.Start(context.Background(), EngineConfig{Tick: time.Millisecond}, time.Minute)
	if err != nil {
		t.Fatalf("start: %v", err)
	}
	backlog, live, unsubscribe, ok := m.Subscribe(id)
	if !ok {
		t.Fatalf("subscribe: run %s not found", id)
	}
	defer unsubscribe()
	m.Delete(id)

	var last world.Event
	if len(backlog) > 0 {
		last = backlog[len(backlog)-1]
	}
	deadline := time.After(2 * time.Second)
	for {
		select {
		case evt, ok := <-live:
			if !ok {
				if last.Type != world.EventTypeRunEnd || last.Payload["reason"] != world.RunEndCancelled {
					t.Fatalf("expected a cancelled run_end, got %+v", last)
				}
				return
			}
			last = evt
		case <-deadline:
			t.Fatalf("timed out waiting for the cancelled run to close")
		}
	}
}
