# FLUX Product Specification

## Product promise

Help developers understand, debug, control, and evaluate AI agent execution.

## Primary users

AI application developers, full-stack engineers, and AI infrastructure engineers.

## Core capabilities

- Run explorer and execution history
- Interactive agent workflow graph
- Chronological event timeline
- Distributed trace and span explorer
- Task, tool, and model request inspector
- Deterministic simulation and replay
- Live agent execution
- Token, cost, latency, and reliability analytics
- Dataset-based workflow evaluation
- External runtime event ingestion

## Execution modes

### Simulation

Deterministic scenarios, virtual time, playback controls, fault injection, event inspection, and replay.

### Live

Coordinator and worker agents, provider adapters, tool registry, parallel execution, retries, timeouts, cancellation, and usage tracking.

Both modes use the same event contracts and frontend observability views.

## Non-goals for the first release

- Kubernetes orchestration
- Agent marketplace
- Multi-region distributed scheduling
- Custom workflow programming language
- Enterprise billing

## Product quality requirements

- Metrics must be derived from actual recorded events.
- Demo data must be clearly identified.
- Historical runs must be replayable without re-running model calls.
- Sensitive payloads must support redaction.
- Project-level authorization must protect all execution data.
