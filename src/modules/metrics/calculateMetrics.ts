import type { Task } from "../../state/types";

export interface Metrics {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
  cancelledTasks: number;
  runningTasks: number;
  completionRate: number;
}

export function calculateMetrics(tasks: Record<string, Task>): Metrics {
  const taskList = Object.values(tasks);
  const completedTasks = taskList.filter((task) => task.status === "complete").length;
  const failedTasks = taskList.filter((task) => task.status === "failed").length;
  const cancelledTasks = taskList.filter((task) => task.status === "cancelled").length;
  const runningTasks = taskList.filter((task) => task.status === "running").length;
  const terminalTasks = completedTasks + failedTasks + cancelledTasks;

  return {
    totalTasks: taskList.length,
    completedTasks,
    failedTasks,
    cancelledTasks,
    runningTasks,
    completionRate: terminalTasks === 0 ? 0 : Math.round((completedTasks / terminalTasks) * 100),
  };
}
