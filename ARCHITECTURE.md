# FLUX Architecture

## Product direction

FLUX is a developer-first AI agent observability and orchestration platform. Simulation and live execution share a domain event contract and observability pipeline.

## Current implementation boundary

The current repository is a React/Vite frontend prototype. It includes a reducer-driven run projection and fixture-based simulation. It does not yet include a backend, persistent event storage, a live LLM runtime, authentication, or production tracing.

## Architecture principles

- Simulation and live execution must emit the same domain events.
- Event history is append-only; UI state is a projection.
- Event ordering is explicit and deterministic.
- Provider and transport implementations stay behind adapters.
- Runtime payloads are validated at system boundaries.
- The initial backend should be a modular monolith.

## Current frontend flow

```text
Scenario fixtures
      |
Deterministic playback
      |
Typed domain events
      |
Run reducer (projection)
      |
Run header / task list / output / activity
```

## Planned target architecture

```text
Web application
      |
Versioned HTTP API + SSE
      |
Application services
      |
Execution adapter
   /          \
Simulation    Live runtime
   \          /
    Event pipeline
         |
Validation + persistence
         |
Trace and metrics projections
         |
PostgreSQL
```

## Next architectural steps

1. Define versioned event envelopes and runtime schemas.
2. Extract a transport-independent event store.
3. Add deterministic simulation scenarios and fault injection.
4. Implement trace/span lifecycle.
5. Introduce API and database packages.
6. Implement live execution behind the same execution adapter.

## Sprint 04 — persisted event pipeline

The API is a Fastify modular-monolith boundary backed by PostgreSQL. `flux_runs` stores run metadata and the last committed sequence; `flux_events` is an append-only event log with a unique `(run_id, sequence)` constraint and globally unique event IDs. The ingestion transaction locks the run row before assigning sequences, so concurrent writers cannot interleave sequence allocation for one run. Client-provided event IDs make retries idempotent.

The HTTP API exposes run creation/list/detail, cursor-based event retrieval, batch ingestion, and an SSE stream. SSE sends the durable backlog after the supplied cursor before registering the connection for newly committed events. Clients reconnect with `Last-Event-ID`; EventSource reconnects automatically. The browser's persistence console can create a run, persist the current fixture, reload stored history, and connect to its stream.

Local development uses `docker compose up -d postgres`, then `npm install`, `npm run api`, and `npm run dev`. Configure `DATABASE_URL` using `.env.example`. This sprint does not add authentication or project-level authorization; the local API is a development boundary only and must not be exposed publicly without those controls.
