import { useMemo, useState } from "react";
import { TaskList } from "./components/TaskList";
import { AgentThoughts } from "./components/AgentThoughts";
import { useAgentRun } from "./state/useAgentRun";
import { runSuccessEvents } from "./mock/fixtures/runSuccess";
import { runErrorEvents } from "./mock/fixtures/runError";
import { calculateMetrics } from "./modules/metrics/calculateMetrics";
import { PersistenceConsole } from "./components/PersistenceConsole";

type Fixture = "success" | "error" | "idle";

function Icon({ children }: { children: string }) {
  return <span className="nav-icon" aria-hidden="true">{children}</span>;
}

function MetricCard({ label, value, detail, accent = "neutral" }: {
  label: string; value: string | number; detail: string;
  accent?: "neutral" | "green" | "blue" | "violet";
}) {
  return <article className="metric-card">
    <div className="metric-topline"><span>{label}</span><span className={`metric-mark ${accent}`} /></div>
    <div className="metric-value">{value}</div>
    <div className="metric-detail">{detail}</div>
  </article>;
}

function StatusBadge({ status }: { status: string }) {
  const label = status === "complete" ? "Completed" : status === "failed" ? "Failed" : status === "running" ? "Running" : "Idle";
  return <span className={`status-badge status-${status}`}><span className="status-dot" />{label}</span>;
}

function RunWorkspace({ fixture, onChangeFixture }: { fixture: Exclude<Fixture, "idle">; onChangeFixture: (fixture: Fixture) => void }) {
  const events = fixture === "success" ? runSuccessEvents : runErrorEvents;
  const run = useAgentRun(events);
  const metrics = useMemo(() => calculateMetrics(run.tasks), [run.tasks]);
  const agents = new Set(Object.values(run.tasks).map((task) => task.agent));
  const toolCalls = Object.values(run.tasks).reduce((sum, task) => sum + task.toolCalls.length, 0);
  const progress = metrics.totalTasks ? Math.round((metrics.completedTasks + metrics.failedTasks + metrics.cancelledTasks) / metrics.totalTasks * 100) : 0;
  const selectedRunId = run.id ?? (fixture === "success" ? "run_001" : "run_002");
  const output = run.finalOutput?.summary;
  const [selectedEventIndex, setSelectedEventIndex] = useState<number | null>(null);
  const selectedEvent = selectedEventIndex === null ? null : run.events[selectedEventIndex] ?? null;
  const formatEventTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", fractionalSecondDigits: 3 });
  const eventSummary = (event: (typeof run.events)[number]) => {
    const record = event as unknown as Record<string, unknown>;
    const target = record.task_id ?? record.run_id ?? record.agent ?? "runtime";
    return `${String(target)} · ${event.type.replaceAll("_", " ")}`;
  };

  return <div className="workspace">
    <header className="topbar">
      <div className="breadcrumbs"><span>Workspace</span><b>/</b><span>Observability</span><b>/</b><strong>Run details</strong></div>
      <div className="topbar-right"><span className="environment"><i /> DEMO ENVIRONMENT</span><button className="avatar-button" aria-label="Workspace profile">LC</button></div>
    </header>

    <main className="main-content">
      <div className="page-heading">
        <div><div className="eyebrow">AGENT OBSERVABILITY <span>·</span> RUN INSPECTOR</div><h1>Run overview</h1><p>Inspect execution flow, agent activity and runtime performance.</p></div>
        <div className="scenario-switcher" aria-label="Choose demo scenario">
          <button className={fixture === "success" ? "selected" : ""} onClick={() => onChangeFixture("success")}>Successful run</button>
          <button className={fixture === "error" ? "selected" : ""} onClick={() => onChangeFixture("error")}>Failed run</button>
          <button onClick={() => onChangeFixture("idle")}>Reset</button>
        </div>
      </div>

      <PersistenceConsole events={events} />

      <section className="metrics-grid" aria-label="Run metrics">
        <MetricCard label="TOTAL TASKS" value={metrics.totalTasks} detail={`${metrics.completedTasks} completed · ${metrics.runningTasks} active`} accent="green" />
        <MetricCard label="AGENTS INVOLVED" value={agents.size} detail="Distinct worker identities" accent="blue" />
        <MetricCard label="TOOL INVOCATIONS" value={toolCalls} detail="Across all task executions" accent="violet" />
        <MetricCard label="COMPLETION RATE" value={`${metrics.completionRate}%`} detail={`${metrics.failedTasks} failed · ${metrics.cancelledTasks} cancelled`} accent="green" />
      </section>

      <section className="run-summary panel">
        <div className="run-summary-main">
          <div className="run-title-row"><span className="run-kicker">CURRENT EXECUTION</span><StatusBadge status={run.status} /></div>
          <h2>{run.query || "Waiting for execution…"}</h2>
          <div className="run-metadata"><span><Icon>⌘</Icon>{selectedRunId}</span><span><Icon>◷</Icon>{run.playback.cursor} / {run.playback.total} events processed</span><span><Icon>◈</Icon>{agents.size} agents</span></div>
        </div>
        <div className="run-progress">
          <div className="progress-copy"><span>Execution progress</span><strong>{progress}%</strong></div>
          <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
          <div className="progress-foot"><span>{metrics.completedTasks} tasks complete</span><span>{metrics.totalTasks} total</span></div>
        </div>
      </section>

      <section className="control-strip panel">
        <div className="control-left">
          <button className="primary-control" onClick={run.playback.playing ? run.controls.pause : run.controls.play}><span>{run.playback.playing ? "Ⅱ" : "▶"}</span>{run.playback.playing ? "Pause replay" : "Resume replay"}</button>
          <button className="secondary-control" onClick={run.controls.step} disabled={run.playback.complete}><span>↦</span> Step event</button>
          <span className="control-divider" />
          <label className="speed-control">Playback speed<select value={run.playback.speed} onChange={(event) => run.controls.setSpeed(Number(event.target.value))}>{[0.25, 0.5, 1, 2, 4].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}</select></label>
        </div>
        <div className="control-right"><span className={run.playback.playing ? "live-indicator active" : "live-indicator"} />{run.playback.complete ? "REPLAY COMPLETE" : run.playback.playing ? "REPLAY IN PROGRESS" : "REPLAY PAUSED"}</div>
      </section>

      <section className="panel timeline-panel">
        <div className="panel-heading"><div><div className="section-eyebrow">EVENT TIMELINE</div><h3>Execution events</h3></div><span className="subtle-count">{run.events.length} RECORDED</span></div>
        <div className="timeline-layout">
          <div className="timeline-list" role="list" aria-label="Execution event timeline">
            {run.events.map((event, index) => {
              const processed = index < run.playback.cursor;
              return <button type="button" role="listitem" key={`${event.timestamp}-${event.type}-${index}`} className={`timeline-event ${selectedEventIndex === index ? "selected" : ""} ${processed ? "processed" : "pending"}`} onClick={() => setSelectedEventIndex(index)} aria-pressed={selectedEventIndex === index}>
                <span className="timeline-marker" />
                <span className="timeline-event-copy"><strong>{event.type.replaceAll("_", " ")}</strong><small>{eventSummary(event)}</small></span>
                <time>{formatEventTime(event.timestamp)}</time>
                {processed ? <span className="timeline-check">✓</span> : null}
              </button>;
            })}
          </div>
          <aside className="event-detail">
            <div className="section-eyebrow">SELECTED EVENT</div>
            {selectedEvent ? <><h4>{selectedEvent.type.replaceAll("_", " ")}</h4><p>{eventSummary(selectedEvent)}</p><div className="event-detail-meta"><span>Timestamp</span><code>{new Date(selectedEvent.timestamp).toISOString()}</code></div><pre>{JSON.stringify(selectedEvent, null, 2)}</pre></> : <p className="muted-note">Select an event to inspect its complete payload and timestamp.</p>}
          </aside>
        </div>
      </section>

      <div className="content-grid">
        <section className="panel execution-panel">
          <div className="panel-heading"><div><div className="section-eyebrow">EXECUTION TRACE</div><h3>Agent workflow</h3></div><span className="subtle-count">{metrics.totalTasks} TASKS</span></div>
          <div className="execution-legend"><span><i className="legend-dot done" />Completed</span><span><i className="legend-dot active" />Running</span><span><i className="legend-dot failed" />Failed</span></div>
          {run.taskOrder.length ? <TaskList state={run} /> : <div className="empty-state"><div className="empty-glyph">⌁</div><strong>Waiting for tasks</strong><p>Task nodes will appear as the coordinator dispatches work.</p></div>}
        </section>

        <aside className="inspector-column">
          <section className="panel inspector-panel">
            <div className="panel-heading"><div><div className="section-eyebrow">RUN INSPECTOR</div><h3>Execution details</h3></div><span className="inspector-symbol">⌘</span></div>
            <div className="detail-list">
              <div><span>Run ID</span><code>{selectedRunId}</code></div>
              <div><span>Runtime mode</span><strong>Deterministic replay</strong></div>
              <div><span>Orchestrator</span><strong>Coordinator</strong></div>
              <div><span>Task state</span><strong>{metrics.completedTasks} / {metrics.totalTasks} complete</strong></div>
              <div><span>Tool calls</span><strong>{toolCalls}</strong></div>
            </div>
          </section>
          <section className="panel activity-panel">
            <div className="panel-heading"><div><div className="section-eyebrow">EVENT STREAM</div><h3>Agent activity</h3></div><span className="subtle-count">{run.agentThoughts.length} EVENTS</span></div>
            {run.agentThoughts.length ? <AgentThoughts thoughts={run.agentThoughts} /> : <p className="muted-note">Agent activity will appear here during execution.</p>}
          </section>
          {output && <section className="panel output-panel">
            <div className="panel-heading"><div><div className="section-eyebrow">RUN ARTIFACT</div><h3>Final output</h3></div><span className="output-check">✓</span></div>
            <p>{output}</p>{run.finalOutput?.citations?.length ? <div className="citation-count">{run.finalOutput.citations.length} source citations attached</div> : null}
          </section>}
          {run.status === "failed" && <section className="panel failure-panel"><div className="failure-title"><span>!</span><strong>Execution failed</strong></div><p>{run.error ?? "The run stopped unexpectedly."}</p></section>}
        </aside>
      </div>
      <footer className="page-footer"><span>FLUX OBSERVABILITY</span><span>DETERMINISTIC REPLAY · LOCAL DEMO</span></footer>
    </main>
  </div>;
}

function EmptyDashboard({ onStart }: { onStart: () => void }) {
  return <div className="empty-dashboard"><div className="empty-dashboard-card"><div className="empty-logo">F</div><div className="eyebrow">FLUX OBSERVABILITY</div><h1>Understand every agent run.</h1><p>Explore execution traces, inspect tool calls and follow multi-agent workflows in real time.</p><button className="primary-control" onClick={onStart}><span>▶</span> Load demo execution</button></div></div>;
}

function App() {
  const [fixture, setFixture] = useState<Fixture>("success");
  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand-lockup"><div className="brand-mark">F</div><div><strong>flux<span>.</span></strong><small>AGENT PLATFORM</small></div></div>
      <div className="workspace-select"><div className="workspace-avatar">L</div><div><strong>Local workspace</strong><small>Development environment</small></div><span>⌄</span></div>
      <div className="nav-section-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        <div className="nav-item active"><Icon>▦</Icon><span>Overview</span><kbd>⌘ 1</kbd></div>
        <div className="nav-item"><Icon>⌁</Icon><span>Runs</span></div>
        <div className="nav-item"><Icon>◫</Icon><span>Agents</span></div>
        <div className="nav-item"><Icon>◎</Icon><span>Evaluations</span><span className="nav-soon">SOON</span></div>
      </nav>
      <div className="nav-section-label project-label">DEVELOPMENT</div>
      <div className="project-link"><span className="project-dot" /> agent-runtime <span className="project-menu">···</span></div>
      <div className="sidebar-bottom">
        <div className="usage-card"><div className="usage-top"><span>WORKSPACE USAGE</span><span>DEMO</span></div><div className="usage-meter"><i /></div><p>Local environment · no data synced</p></div>
        <div className="user-profile"><div className="profile-avatar">LC</div><div><strong>Local developer</strong><small>Workspace owner</small></div><span>···</span></div>
      </div>
    </aside>
    {fixture === "idle" ? <EmptyDashboard onStart={() => setFixture("success")} /> : <RunWorkspace fixture={fixture} onChangeFixture={setFixture} />}
  </div>;
}

export default App;
