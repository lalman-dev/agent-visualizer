import { useState } from "react";
import type { Task } from "../state/types";

const STATUS_CONFIG: Record<string, { dot: string; badge: string; label: string; border: string }> = {
  running: { dot: "bg-blue-400 animate-pulse", badge: "text-blue-300 bg-blue-400/10 border-blue-500/30", label: "Running", border: "border-blue-500/25" },
  complete: { dot: "bg-lime-300", badge: "text-lime-300 bg-lime-400/10 border-lime-500/25", label: "Complete", border: "border-zinc-700/80" },
  failed: { dot: "bg-rose-400", badge: "text-rose-300 bg-rose-400/10 border-rose-500/30", label: "Failed", border: "border-rose-900/50" },
  cancelled: { dot: "bg-zinc-500", badge: "text-zinc-400 bg-zinc-500/10 border-zinc-600/30", label: "Cancelled", border: "border-zinc-800" },
};

interface Props { task: Task; interrupted?: boolean; }

export function TaskItem({ task, interrupted = false }: Props) {
  const [manuallyOpen, setManuallyOpen] = useState(false);
  const open = task.status === "running" ? true : task.status === "complete" || task.status === "cancelled" ? false : manuallyOpen;
  const cfg = STATUS_CONFIG[task.status] ?? STATUS_CONFIG.running;

  return <article className={`task-card task-enter ${interrupted ? "opacity-45" : ""} ${cfg.border}`}>
    <button type="button" className="task-card-head" onClick={() => setManuallyOpen((value) => !value)} aria-expanded={open}>
      <span className={`task-status-dot ${cfg.dot}`} />
      <span className="task-main-label"><strong>{task.label}</strong><small>{task.agent}</small></span>
      {task.retries > 0 && <span className="task-retry">↺ {task.retries}</span>}
      {interrupted && <span className="task-interrupted">INTERRUPTED</span>}
      {!interrupted && <span className={`task-status-badge ${cfg.badge}`}>{cfg.label}</span>}
      <span className={`task-chevron ${open ? "is-open" : ""}`}>⌄</span>
    </button>
    {open && <div className="task-details">
      {task.toolCalls.length > 0 && <div className="task-detail-section"><div className="task-detail-label">TOOL CALLS</div>
        {task.toolCalls.map((call) => <div key={call.id} className="tool-call-card"><div className="tool-call-head"><span className="tool-icon">⌘</span><strong>{call.tool}</strong><span className={`tool-call-state ${call.status === "complete" ? "done" : ""}`}>{call.status ?? "pending"}</span></div><p>{call.input}</p>{call.output && <div className="tool-output">↳ {call.output}</div>}</div>)}
      </div>}
      {task.outputs.length > 0 && <div className="task-detail-section"><div className="task-detail-label">OUTPUT</div>
        {task.outputs.map((output, index) => <p className={`task-output ${output.isFinal ? "final" : ""}`} key={index}>{output.content}{output.isFinal && output.qualityScore != null && <span className="quality-score"> · quality {Math.round(output.qualityScore * 100)}%</span>}</p>)}
      </div>}
      {task.error && <div className="task-error">{task.error}</div>}
      {task.status === "cancelled" && task.message && <div className="task-cancelled">{task.message}</div>}
    </div>}
  </article>;
}
