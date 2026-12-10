<div align="center">

# FLUX - An Agent Workflow Visualizer

**Real-time execution platform for AI multi-agent workflows.**

Most AI interfaces hide complexity behind a loading spinner.  
Agent Visualizer makes the entire execution process visible.

[![Live Demo](https://img.shields.io/badge/Live-agent--visualizer.vercel.app-6366F1?style=flat-square&logo=vercel&logoColor=white)](https://agent-visualizer.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-lalman--dev%2Fagent--visualizer-181717?style=flat-square&logo=github)](https://github.com/lalman-dev/agent-visualizer)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)

</div>

---

![Agent Visualizer Demo](public/demo.gif)

---

## The Problem

Modern AI systems aren't simple request–response flows. A single user query can spawn:

- Multiple agents working in parallel
- Tool calls with intermediate results
- Tasks that fail, retry, or get cancelled mid-flight
- Streaming partial outputs before the final answer arrives

Every production AI system deals with this complexity. Almost none surface it to the user. The result: users see a spinner, then an answer — with no understanding of what happened in between, or why it failed.

---

## The Solution

Agent Visualizer is a frontend execution panel that maps every event in an AI workflow to a clear, real-time UI state. Built for analysts who need to trust the AI system they're watching — not just consume its output.

---

## Demo

> Select a scenario using the buttons at the top of the UI — no code changes needed.

**Success Run** → Full happy-path with parallel agents, streaming output, retry, and synthesis  
**Error Run** → Coordinator failure mid-run with interrupted agents  
**Reset** → Returns to idle state

---

## What It Handles

| Execution State | UI Treatment |
|---|---|
| Task running | Amber dot · "Running" badge · elapsed time |
| Parallel execution | "PARALLEL · N AGENTS" grouped container with left-border accent |
| Task complete | Green dot · "Complete" badge |
| Tool call fired | Expandable inline tool call row with input label |
| Streaming output | Partial text with `...` suffix, updates live |
| Retry | Retry counter badge rendered on the task card |
| Stopped early | Neutral grey — cancellation is a decision, not an error |
| Run failed | Red "RUN FAILED" panel with coordinator error message |

---

## Architecture

### Event-Driven State Machine

Every UI update flows through a single reducer:

Event Stream → Reducer → Normalized State → UI

No local component state for execution data. Every transition is a pure function of the previous state and the incoming event — predictable, traceable, and testable.

### Typed Event Model

```typescript
type AgentEvent =
  | RunStartedEvent
  | TaskSpawnedEvent
  | ToolCallEvent
  | TaskUpdateEvent
  | PartialOutputEvent
  | RunCompletedEvent
  | RunErrorEvent;
```

Strong TypeScript unions enforce contracts across the entire event pipeline. Adding a new event type surfaces every unhandled case at compile time — not at runtime.

### Normalized State

```typescript
interface RunState {
  run: Run | null;
  tasks: Record<string, Task>;  // O(1) lookup by task ID
  taskOrder: string[];           // stable render order
}
```

Tasks update in O(1) regardless of how many events arrive. Render order is stable even when events arrive out of sequence — which they do in real streaming systems.

### Mock Streaming Engine

```typescript
class MockEventEmitter {
  emit(event: AgentEvent, delay: number): void
  on(handler: (event: AgentEvent) => void): void
  cleanup(): void
}
```

Simulates variable-delay SSE with pub-sub architecture and jitter (`index * 800ms + random offset`). Replacing it with a real WebSocket or SSE transport requires changing exactly one file. The reducer, state, and UI are completely transport-agnostic.

---

## UI Structure

RunHeader
query · status badge (LIVE / COMPLETE / FAILED) · progress bar · elapsed time · task count

TaskList
TaskItem
agent name · status badge · tool calls (expandable) · retry counter
partial outputs (streaming) · final output
ParallelGroup
"PARALLEL · N AGENTS" label · left-border accent
└── TaskItem × N (all running concurrently)

FinalOutput
summary text · citations

AgentThoughts
coordinator reasoning · numbered steps

---

## Key Design Decisions

Full rationale in [DECISIONS.md](./DECISIONS.md). Summary:

**Reducer over scattered useState**  
Execution involves interdependent state across many tasks. A single reducer makes every transition auditable. `useReducer` was the only architecture that scaled to parallel + retry + cancellation logic without state desync.

**Normalized task storage**  
`Record<string, Task>` over an array. Task updates by ID are O(1). Arrival order is preserved separately in `taskOrder`. This is the same pattern Redux and most production state libraries use for collections.

**Parallel group visual treatment**  
Tasks sharing a `parallel_group` render inside a labeled container with a left-border accent. Concurrency is communicated spatially — no graph or DAG required.

**Cancelled ≠ failed**  
"Stopped early" renders in neutral grey, not red. Cancellation is a coordinator decision — intentional, not an error. Conflating the two would mislead analysts watching live runs.

**Agent thoughts separated**  
Model reasoning renders below the task timeline, not inline. Analysts care about task status first, reasoning second. Mixing them buries the execution flow in noise.

**Partial outputs inline**  
Streaming text renders directly inside the task card with `...` suffix. Analysts see work progressing in real time without waiting for a complete answer.

---

## Project Structure

```
src/
├── components/
│ ├── RunHeader.tsx # Query, status badge, progress bar, elapsed time
│ ├── TaskList.tsx # Ordered task timeline
│ ├── TaskItem.tsx # Single task — tool calls, outputs, retry info
│ ├── ParallelGroup.tsx # Grouped concurrent tasks with visual accent
│ └── AgentThoughts.tsx # Coordinator reasoning panel
├── state/
│ ├── types.ts # AgentEvent union, Task, Run, RunState
│ ├── reducer.ts # Pure state machine — all transitions here
│ └── useAgentRun.ts # Hook: emitter → reducer → UI
├── mock/
│ ├── eventEmitter.ts # MockEventEmitter with variable timing and jitter
│ └── fixtures/
│ ├── runSuccess.ts # Full happy-path event sequence
│ └── runError.ts # Partial run → coordinator run_error
└── utils/
└── groupTasks.ts # Extracts parallel groups for rendering
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | React 19 · functional components · Hooks |
| Language | TypeScript · strict mode |
| Styling | Tailwind CSS · zero UI libraries |
| Bundler | Vite |
| Deployment | Vercel |

---

## Scenarios

### Success Run
Sequential task (`filing_fetcher`) completes first. Three peer agents fire in parallel (`peer_fetcher × 3`) — two complete, one gets retried once then stopped early by the coordinator. Synthesis task runs last and completes. Final output with citations rendered.

### Error Run
One task completes. Two parallel agents are interrupted mid-flight. Coordinator encounters an unrecoverable error. Run terminates with `RUN FAILED` and a partial-results note.

---

## Running Locally

```bash
git clone https://github.com/lalman-dev/agent-visualizer.git
cd agent-visualizer
npm install
npm run dev
```

Open `http://localhost:5173`

---

## Roadmap

- [ ] **Retry Storm scenario** — task failing 3× before succeeding; demonstrates retry depth
- [ ] **Scenario selector cards** — replace empty state with interactive scenario cards
- [ ] **Expandable tool call payloads** — show input params and response in collapsible JSON viewer
- [ ] **Timeline bar** — horizontal visualization of when each task ran relative to total elapsed time
- [ ] **Playback speed control** — 0.5× / 1× / 2× slider adjusting MockEventEmitter delay multiplier
- [ ] **Export run as JSON** — download complete event log; demonstrates event-sourcing understanding
- [ ] **Real SSE / WebSocket transport** — replace MockEventEmitter with live backend connection

---

## What This Demonstrates

- **Reducer-based state machine** for complex async UI — not useState scattered across components
- **TypeScript event union types** enforcing contracts across the full event pipeline
- **Parallel execution visualization** — concurrency made spatially explicit without a graph library
- **Streaming partial outputs** — progressive rendering as data arrives
- **Transport-agnostic architecture** — swapping mock SSE for real WebSocket requires changing one file
- **Production UX thinking** — cancellation, failure, and retry treated as distinct states, not collapsed into a generic "error"
- **Normalized state design** — same pattern used in Redux, Zustand, and production state systems

---

## Author

**Lalman** — Full-Stack Engineer · Frontend-Focused

[lalman.dev](https://lalman.dev) &nbsp;·&nbsp;
[lalman.dev/uae](https://lalman.dev/uae) &nbsp;·&nbsp;
[github.com/lalman-dev](https://github.com/lalman-dev) &nbsp;·&nbsp;
[linkedin.com/in/lalman-dev](https://linkedin.com/in/lalman-dev)



## Sprint 04: local event API

Requirements: Node.js 20+, Docker, and PostgreSQL (Docker Compose is provided).

```bash
cp .env.example .env
docker compose up -d postgres
npm install
npm run api
```

In another terminal run `npm run dev`. The persistence console appears above the run metrics. Use **Persist current demo run** to create a durable run and write its event history. Select a stored run to reload its events, then connect the live stream. The API listens on `http://localhost:8787`; health is available at `/health`.

The API applies `server/migrations/0001_event_pipeline.sql` at startup. Do not expose this development API to the public internet: authentication and project authorization are not included in this sprint.

## Sprint 05 — Live local runtime and orchestration

Sprint 05 adds a real execution lifecycle to the existing persisted event pipeline. It does **not** call an LLM or external provider; provider adapters are reserved for Sprint 06. The included local tools make orchestration behavior testable without API keys or network dependencies.

### Runtime API

- `GET /v1/runtime/workflows` — list registered workflows and tools.
- `POST /v1/runtime/execute` — create a persisted run and start a workflow asynchronously.
- `POST /v1/runs/:runId/cancel` — request cancellation of an active runtime run.
- Existing run history and SSE endpoints expose runtime events immediately.

Example:

```bash
curl -s -X POST http://127.0.0.1:8787/v1/runtime/execute \\
  -H 'Content-Type: application/json' \\
  -d '{"query":"Compare agent orchestration patterns","workflow_id":"research_brief"}'
```

The response includes a `run_id`. Use that ID with `GET /v1/runs/:runId`, `/events`, or `/stream`.

### Included runtime behavior

- Coordinator with a registered workflow and tool registry.
- Two worker tasks execute concurrently, then a dependent synthesis task runs.
- Unique tool-call IDs and lifecycle events are persisted through the Sprint 04 event store.
- Configurable per-task timeout and bounded retry count.
- Cooperative cancellation endpoint.
- Three deterministic local tools; no provider credentials are required.

### Validation

Run `npm run test` for runtime contract tests and `npm run check` for typecheck, lint, tests, and production build.
