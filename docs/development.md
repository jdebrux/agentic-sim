# Development

With [just](https://github.com/casey/just) installed, `just` lists the common tasks and `just ci` runs CI's checks. The underlying commands:

```bash
go build -o ./bin/simserver ./cmd/simserver   # build
go test ./... -v -cover                        # test everything (what CI runs)
go test ./internal/simulation/... -run TestEngineDefaultAgents -v   # single test
go vet ./...                                   # must pass (CI enforces)
golangci-lint run ./...                        # advisory only (CI tolerates failures)
docker build -t simserver .                    # multi-stage (viewer → Go → distroless nonroot)
```

### Web viewer

The viewer in `web/viewer/` is a Vite + React + TypeScript (strict) + PixiJS v8 app, served by simserver at `/ui/` via `go:embed`. It needs Node 26 and pnpm 12 (versions pinned in `web/viewer/.nvmrc` and `package.json`).

```bash
cd web/viewer
pnpm install
pnpm dev               # Vite on :5173/ui/, proxying /simulate, /health, /metrics to simserver on :8080
pnpm storybook         # component and sprite mockups on :6006
pnpm test              # unit (Node) + browser + story tests in headless Chromium
pnpm lint              # Biome (lint + format); pnpm lint:fix to apply fixes
pnpm typecheck
pnpm build             # writes dist/, which the next `go build` embeds
```

Only `web/viewer/dist/.gitkeep` is committed, so `go build` and `go test` work without Node. A binary built before `pnpm build` serves build instructions at `/ui/` instead of the viewer, and the Docker image always builds the viewer first.

All rendering goes through `PixelStage` (`src/pixi/PixelStage.tsx`). It draws into a low-resolution buffer and upscales it by a whole number of *device* pixels with `image-rendering: pixelated`, so art pixels stay sharp at any devicePixelRatio. `PixelStage.browser.test.tsx` enforces this by screenshotting the calibration grid at 1–4× (DPR 1 and 2) and failing on any blended colour.

Branch names pushed to the remote (other than `main`) must match `^(feat|feature|fix|chore|docs|refactor|test|perf)/[a-z0-9._-]+$`.

## Project layout

```
cmd/simserver/       entrypoint: telemetry → config → manager → HTTP server
internal/config/     env-var config (PORT, TICK_MS only)
internal/api/        HTTP handlers, request/response types, A2A agent-card serving
internal/simulation/ Engine (tick loop, rules), Manager (run lifecycle), A2A client
internal/world/      pure domain types: World, AgentState, Location, Event, WorldView, AgentAction
internal/telemetry/  OpenTelemetry setup and metric definitions
web/                 go:embed package for the viewer; web/viewer/ is the Vite + React + PixiJS app
examples/            reference A2A agent implementations
```

## Observability

Every tick, action, and A2A round-trip is an OpenTelemetry span; ticks, actions, decision latency/errors, and A2A round-trip latency are recorded as metrics. Traces print to stdout by default, or export via OTLP/gRPC if `OTEL_EXPORTER_OTLP_ENDPOINT` is set. For a live view of a specific run without a tracing backend, `/simulate/{id}/stream` is usually the faster path.

## Environment variables

| Variable | Default | Applies to |
|---|---|---|
| `PORT` | `8080` | `simserver` |
| `TICK_MS` | `1000` | `simserver` — default tick interval |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | *(stdout)* | `simserver` — OpenTelemetry collector |
| `MODEL` | `gpt-4o` | example agents — any [LiteLLM](https://docs.litellm.ai/docs/providers) model string |
| `API_KEY` | *(unset)* | example agents — falls back to LiteLLM's provider auto-detection if unset |
| `API_BASE` | *(unset)* | example agents — custom endpoint for self-hosted models |
