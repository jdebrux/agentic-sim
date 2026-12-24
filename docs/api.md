# API reference

## HTTP API

| Endpoint | Method | Description |
|---|---|---|
| `/health` | GET | `{"status", "uptime_seconds", "active_run_count"}` |
| `/.well-known/agent-card.json` | GET | simserver's own A2A Agent Card |
| `/simulate` | GET | Every run held: `{"runs": [{"id", "status", "ticks", "events"}]}` |
| `/simulate` | POST | Start a run; returns `{"id", "status"}` immediately (the run continues after the response) |
| `/simulate/{id}` | GET | Run status: `{"id", "status", "ticks", "events", "error"}` |
| `/simulate/{id}` | DELETE | Stop (if active) and forget a run — `204`/`404` |
| `/simulate/{id}/events` | GET | Full recorded event history for the run |
| `/simulate/{id}/stream` | GET | Server-Sent Events: replays history, then streams live until the run ends; resumes from `Last-Event-ID` (see [the data contract](viewer-data-contract.md)) |
| `/metrics` | GET | Aggregate counters across all runs (total/running/completed, ticks, events) |
| `/ui/` | GET | Embedded web viewer (see [Development](development.md#web-viewer)) |

## Configuring a run

`POST /simulate` takes agents and locations inline — nothing is hardcoded beyond a fallback default (two placeholder agents, three placeholder locations) used only when a field is omitted entirely.

```json
{
  "duration_ms": 30000,
  "tick_ms": 1000,
  "agents": [
    {
      "id": "alice",
      "name": "Alice",
      "location": "loc_default",
      "traits": {"friendliness": 7, "curiosity": 3},
      "goals": ["explore", "trade"],
      "energy": 100,
      "credits": 10,
      "agent_card_url": "http://localhost:9001"
    }
  ],
  "locations": [
    {"id": "loc_default", "name": "Central Plaza"},
    {"id": "loc_market", "name": "Marketplace"},
    {"id": "loc_park", "name": "Park"}
  ]
}
```

An agent only actually participates (gets asked to decide each tick) if `agent_card_url` points at a reachable A2A server. Agents without one are seeded into the world but never act.

An agent may also declare a `model` (for example `anthropic/claude`). The viewer uses it to pick how the agent looks; nothing verifies it.

`memory_events` sets how many witnessed events each agent is sent (default 10, `0`
for the last tick only).

Each tick, every agent's `Decide` call runs concurrently and is bounded by `decision_timeout_ms` (default: the tick duration itself, so no agent can outlast its own tick). An agent that errors or blows past its timeout degrades to `idle` for that tick — it never stalls the others or the run as a whole.

The event stream is described in [the data contract](viewer-data-contract.md).
The actions agents can take are in the [README](../README.md#actions).
