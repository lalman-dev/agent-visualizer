# FLUX Implementation Plan

## Milestone 0 — Stabilize the core
- [x] Fix run error message loss.
- [x] Fix task metric status mismatch.
- [x] Make fixture timestamps stable.
- [x] Add deterministic timestamp-driven playback.
- [x] Add pause, resume, step, and playback speed controls.
- [x] Improve tool result association and support call IDs.
- [ ] Add schema validation and event versioning.
- [ ] Add automated test runner and core tests.

## Milestone 1 — Simulation engine
- [x] Deterministic event ordering and playback.
- [ ] Scenario registry.
- [ ] Seeded fault injection.
- [ ] Seek and replay from arbitrary event sequence.
- [ ] Export/import event logs.
- [ ] Simulation contract tests.

## Milestone 2 — Observability UI
- [ ] Application shell and navigation.
- [ ] Dashboard and run explorer.
- [ ] Interactive workflow graph.
- [ ] Trace waterfall.
- [ ] Inspector and event timeline.

## Milestone 3 — Backend and persistence
- [ ] Fastify API.
- [ ] PostgreSQL and Drizzle.
- [ ] Append-only event persistence.
- [ ] Run and trace projections.
- [ ] SSE streaming and cursor-based recovery.

## Milestone 4 — Live runtime
- [ ] Coordinator and worker runtime.
- [ ] Provider adapters.
- [ ] Tool registry.
- [ ] Parallel scheduling.
- [ ] Retry, timeout, and cancellation.
- [ ] Usage and cost capture.

## Milestone 5 — Advanced observability
- [ ] Trace/span lifecycle.
- [ ] Critical path.
- [ ] Cost and latency analytics.
- [ ] Failure diagnostics.
- [ ] Run comparisons.

## Milestone 6 — Evaluation and integrations
- [ ] Evaluation datasets.
- [ ] Evaluators and scorecards.
- [ ] External event ingestion.
- [ ] OpenTelemetry-compatible export.

## Milestone 7 — Production readiness
- [ ] Authentication and project isolation.
- [ ] Secret management and redaction.
- [ ] Retention policies.
- [ ] Load and security testing.
- [ ] Deployment automation.

## Sprint 04 — Event pipeline and persistence
- [x] Versioned event envelope fields (event ID, run ID, sequence, schema version, type, timestamps, payload).
- [x] PostgreSQL run and append-only event tables with indexes and uniqueness constraints.
- [x] Transactional ingestion with per-run row locking and idempotent event IDs.
- [x] Run creation, listing, detail, and cursor-based event retrieval APIs.
- [x] SSE backlog recovery and live event fan-out.
- [x] Frontend persistence console for fixture ingestion, stored-run retrieval, and stream connection.
- [ ] Authentication, project isolation, rate limits, and production deployment hardening.
- [ ] Automated API/database integration tests against PostgreSQL.
