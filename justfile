[private]
default:
    @just --list

# Run simserver.
[group('server')]
run port="8080" tick_ms="1000":
    PORT={{ port }} TICK_MS={{ tick_ms }} go run ./cmd/simserver

# Run the rule-based demo agent. Each agent needs its own port.
[group('server')]
agent port="9003":
    CHATTY=1 PORT={{ port }} go run ./examples/go-agent

# Build bin/simserver. It embeds the last viewer build.
[group('server')]
build:
    go build -o ./bin/simserver ./cmd/simserver

# Run Go tests. Arguments replace the default packages and flags.
[group('server')]
test *args="./... -cover":
    go test {{ args }}

# Vet and lint Go. Needs golangci-lint installed.
[group('server')]
lint:
    go vet ./...
    golangci-lint run ./...

# Install viewer dependencies.
[group('viewer')]
[working-directory: 'web/viewer']
install:
    pnpm install --frozen-lockfile

# Serve the viewer on :5173/ui/. It expects simserver on :8080.
[group('viewer')]
[working-directory: 'web/viewer']
dev:
    pnpm dev

# Serve Storybook on :6006.
[group('viewer')]
[working-directory: 'web/viewer']
storybook:
    pnpm storybook

# Build the viewer into dist/ for simserver to embed.
[group('viewer')]
[working-directory: 'web/viewer']
build-viewer:
    pnpm build

# Run viewer tests.
[group('viewer')]
[working-directory: 'web/viewer']
test-viewer:
    pnpm test

# Lint, format-check and typecheck the viewer.
[group('viewer')]
[working-directory: 'web/viewer']
lint-viewer:
    pnpm lint
    pnpm typecheck

# Apply Biome fixes.
[group('viewer')]
[working-directory: 'web/viewer']
fix:
    pnpm lint:fix

# Redraw the README pictures.
[group('viewer')]
[working-directory: 'web/viewer']
readme-art:
    pnpm readme:header

# Start the stack in Docker. The LLM agents need API_KEY or API_BASE.
[group('docker')]
up:
    docker compose up -d --build

# Stop the Docker stack.
[group('docker')]
down:
    docker compose down

# Run CI's checks locally, except the Docker build and advisory lint.
ci:
    go mod tidy -diff
    go vet ./...
    go test ./... -cover
    cd web/viewer && pnpm run ci
