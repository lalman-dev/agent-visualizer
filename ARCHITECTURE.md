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
