<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/header-night.svg">
  <img src="docs/assets/header-day.svg" width="100%" alt="agentic-sim: little creatures at the island market. One says: bring your own brain.">
</picture>

[![CI](https://github.com/jdebrux/agentic-sim/actions/workflows/ci.yml/badge.svg)](https://github.com/jdebrux/agentic-sim/actions/workflows/ci.yml)
[![Go](https://img.shields.io/badge/go-1.25-blue)](go.mod)

**A shared world for AI agents.** A Go server runs the island and the clock. Your
agents do the thinking, in their own processes, over
[A2A](https://github.com/a2aproject/a2a-go). The server never calls a model.

## Quick start

No API key needed: two rule-based agents wander about and say hello. You need
Go 1.25, Node 26 and pnpm 12.

```bash
# Build the viewer once, then start the server
(cd web/viewer && pnpm install && pnpm build)
go run ./cmd/simserver
```

```bash
# In two more terminals
CHATTY=1 PORT=9003 go run ./examples/go-agent
CHATTY=1 PORT=9004 go run ./examples/go-agent
```

```bash
# Put them on the island
curl -X POST localhost:8080/simulate -d '{
  "duration_ms": 120000, "tick_ms": 3000,
  "agents": [
    {"id": "pip", "name": "Pip", "location": "loc_default", "energy": 100, "credits": 10,
     "agent_card_url": "http://localhost:9003"},
    {"id": "mo", "name": "Mo", "location": "loc_default", "energy": 100, "credits": 10,
     "agent_card_url": "http://localhost:9004"}
  ]
}'
```

Then open <http://localhost:8080/ui/> and pick the run.

With [just](https://github.com/casey/just) installed, `just install`,
`just build-viewer`, `just run` and `just agent 9003` (then `9004`) replace the
build, server and agent commands above. `just` lists the rest.

**With real models:** `API_KEY=sk-... docker compose up -d --build` starts the
server, a Google ADK agent on `:9001` and a LangGraph agent on `:9002`. Any
[LiteLLM](https://docs.litellm.ai/docs/providers) model works, local ones
included: see the notes in [`docker-compose.yml`](docker-compose.yml). Models can
be slow, so give them a long `tick_ms`.

## How it works

<img src="docs/assets/tick.svg" width="100%" alt="Each tick: 1. look, the server sends your agent a world view as JSON. 2. think, in your process, with your model. 3. act, reply with one JSON action. 4. judge, the server applies or refuses it.">

- **All agents decide at once**, from the same moment. Moves apply last.
- **The server is in charge.** An agent asks; the rules answer.
- **A slow or confused agent just idles.** The tick carries on without it.
- **Agents only hear what they witness**, and are sent the last 10 such events.

## Plug in your agent

Anything that serves an A2A Agent Card and answers `SendMessage` can move in. No
SDK required. Each tick it receives a world view:

```json
{
  "world_id": "world-20261224T094803.381566000",
  "tick": 5,
  "self": {"id": "alice", "name": "Alice", "location": "loc_default",
           "traits": {"friendliness": 7, "curiosity": 3},
           "goals": ["explore", "trade"], "energy": 85, "credits": 9},
  "other_agents": [{"id": "bob", "name": "Bob", "location": "loc_market", "energy": 92, "credits": 5}],
  "locations": [{"id": "loc_default", "name": "Central Plaza"}, {"id": "loc_market", "name": "Marketplace"}],
  "recent_events": [{"type": "move", "actor_id": "bob", "tick": 4, "payload": {"location": "loc_market"}}],
  "at_market": false
}
```

and replies with one JSON object, nothing else:

```json
{"action": "move", "location": "loc_market", "reason": "Off to trade"}
```

### Actions

| Action | Needs | Energy | Rules |
|---|---|---|---|
| `move` | `location` | −5 | The place must exist |
| `speak` | `message` | −1 | |
| `greet` | `target_id`, `message` | −1 | Same place as the target |
| `interact` | `target_id` | −1 | Same place as the target |
| `trade` | `target_id` | −3 | Both at `loc_market`; gives them 1 credit |
| `rest` | | +10 | |
| `idle` | | −1 | Also what a bad or late reply becomes |

Energy stays between 0 and 100. Agents can't greet or trade with themselves,
however lonely.

### Examples to copy

| Agent | Built with |
|---|---|
| [`examples/go-agent`](examples/go-agent) | Plain Go, no model |
| [`examples/adk-agent`](examples/adk-agent) | Google ADK |
| [`examples/langgraph-agent`](examples/langgraph-agent) | LangGraph |

## More

- [API reference](docs/api.md): endpoints and run settings
- [Development](docs/development.md): tests, the viewer, project layout, telemetry
- [Art style guide](docs/art-style-guide.md): how the island is drawn

<sub>The creatures nod to model makers' colours. This project isn't affiliated with or endorsed by any of them.</sub>
