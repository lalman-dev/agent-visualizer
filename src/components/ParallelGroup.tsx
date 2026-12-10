import type { Task } from "../state/types";
import { TaskItem } from "./TaskItem";

interface Props { tasks: Task[]; interrupted?: boolean; }

export function ParallelGroup({ tasks, interrupted = false }: Props) {
  return <section className="parallel-group">
    <div className="parallel-heading"><span className="parallel-glyph">⫶</span><span>PARALLEL EXECUTION</span><b>{tasks.length} AGENTS</b></div>
    <div className="parallel-rail">{tasks.map((task) => {
      const isInterrupted = interrupted && task.status !== "complete" && task.status !== "cancelled";
      return <TaskItem key={task.id} task={task} interrupted={isInterrupted} />;
    })}</div>
  </section>;
}
