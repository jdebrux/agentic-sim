# Viewer data contract

How an observer rebuilds a run's state at any tick from simserver's event stream.

## Transport

`GET /simulate/{id}/stream` is Server-Sent Events. Each frame is:

```
id: <seq>
data: <event JSON>
```

There is no `event:` field, so every frame arrives on `EventSource.onmessage`.
Action types come from agents unchecked, and putting one on an `event:` line
would let an agent inject frames.

The server replays the run's history, then streams live, and closes the
connection when the run ends. With a `Last-Event-ID` header it replays only
events after that `seq`. `GET /simulate/{id}/events` returns the same events as
one JSON document.

## Event

| Field | Meaning |
|---|---|
| `seq` | Position in the run, from 1, with no gaps. **The only ordering key** |
| `id` | Unique, but opaque: don't parse or sort by it |
| `tick` | World timestep, see below |
| `timestamp` | Wall clock, for display only |
| `type` | `run_start`, `tick`, `run_end`, or an action type |
| `actor_id`, `target_id` | Action events only |
| `payload` | Depends on `type` |

| `type` | `payload` |
|---|---|
| `run_start` | `tick_ms`, `duration_ms`, `locations[]`, `agents[]` (with `traits`, `goals`, `connected`, and `model` if one was declared) |
| `tick` | `snapshot`: `timestep`, `agents[]`, `locations[]` |
| `run_end` | `reason`: `completed` or `cancelled` (the run was deleted) |
| anything else | An action: `message`, `reason`, `location`, `energy_*`, `error`, trade credits |

`run_start` is always first and `run_end` always last. An agent with
`connected: false` could not be reached: it is in the world but never acts.

`model` is the optional string sent with the agent in `POST /simulate`, such as
`anthropic/claude`. It only chooses how the agent looks: nothing verifies it.

## Ticks

Actions stamped `tick: T` are applied to the world at timestep `T` and produce
the snapshot stamped `T + 1`. Snapshot 0 is the state before anything happened.
Within a tick, moves are applied after all other actions.

## State and story

**State comes from snapshots; actions only explain it.** Observers never re-run
engine rules (a failed action can still cost energy, for example). The state at
tick `T` is the latest snapshot at or before `T`, for both live view and
scrubbing, so the two cannot disagree. The actions that led into it are those
stamped `T - 1`.

## Delivery

A subscriber that falls more than 1024 events behind is disconnected, never
silently skipped, and resumes by `Last-Event-ID`. The viewer client also checks
`seq` itself: on a gap it reopens the stream from the start and ignores what it
has, and gives up if the replay has the same gap.

The client must close the stream on `run_end`, or `EventSource` reconnects.
Runs live in memory: after a delete or a server restart the stream returns 404.

## Robustness

Treat locations and action types as open sets: a run can define its own
locations, and an agent can send any action type. Agent-supplied strings
(`type`, `message`, `reason`, `location`, `target_id`) are untrusted text.

## Code

- Go: `internal/world/{events,run,snapshot}.go`, `internal/simulation/manager.go`
- Client: `web/viewer/src/api/` (`parse`, `runLog`, `watchRun`, `store`)
- Contract test: `internal/api/contract_test.go` compares a live `go-agent` run
  with the recording the client tests replay. After changing an event's shape:
  `go test ./internal/api -run TestEventContract -update`
