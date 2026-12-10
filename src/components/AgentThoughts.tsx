import type { AgentThought } from "../state/types";

export function AgentThoughts({ thoughts }: { thoughts: AgentThought[] }) {
  if (thoughts.length === 0) return null;
  return <div className="activity-feed">{thoughts.slice(-6).reverse().map((item, index) => <div className="activity-item" key={`${item.timestamp}-${index}`}>
    <span className="activity-marker" />
    <div><p>{item.thought}</p><small>{item.taskId ? `TASK ${item.taskId}` : "COORDINATOR"} <span>·</span> {new Date(item.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</small></div>
  </div>)}</div>;
}
