# syntax=docker/dockerfile:1.6

# Global build args must precede the first FROM to be usable in every stage's FROM line.
ARG NODE_VERSION=26
ARG GO_VERSION=1.25.3

##
## Viewer (web/viewer → dist, embedded into simserver by go:embed)
##
FROM node:${NODE_VERSION}-bookworm-slim AS viewer

WORKDIR /src/web/viewer
RUN npm install -g pnpm@12.30.1

COPY web/viewer/package.json web/viewer/pnpm-lock.yaml web/viewer/pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir /pnpm/store

COPY web/viewer/ ./
RUN pnpm build

##
## Build
##
FROM golang:${GO_VERSION}-bookworm AS builder

WORKDIR /src

COPY go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    go mod download

COPY . .
COPY --from=viewer /src/web/viewer/dist ./web/viewer/dist

RUN --mount=type=cache,target=/go/pkg/mod \
    --mount=type=cache,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -o /out/simserver ./cmd/simserver

##
## Runtime
##
FROM gcr.io/distroless/static:nonroot
WORKDIR /app
COPY --from=builder /out/simserver /app/simserver

# Default port (can be overridden by PORT env)
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/app/simserver"]
