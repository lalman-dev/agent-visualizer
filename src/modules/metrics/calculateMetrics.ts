export interface Metrics {
  totalTasks: number;
  completedTasks: number;
  failedTasks: number;
}

export function calculateMetrics(tasks: Record<string, any>): Metrics {
  const taskList = Object.values(tasks);

  return {
    totalTasks: taskList.length,
    completedTasks: taskList.filter((task: any) => task.status === "completed")
      .length,
    failedTasks: taskList.filter((task: any) => task.status === "failed")
      .length,
  };
}
