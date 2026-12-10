import type { RunState, Task, Event } from "./types";

export const initialState: RunState = {
  id: null,
  query: "",
  status: "idle",
  startTime: null,
  tasks: {},
  taskOrder: [],
  agentThoughts: [],
  error: null,
};

export function reducer(state: RunState, event: Event): RunState {
  switch (event.type) {
    case "run_started":
      return {
        ...initialState,
        id: event.run_id,
        query: event.query,
        status: "running",
        // Wall-clock anchor for the elapsed-time label; event timestamps remain the replay clock.
        startTime: Date.now(),
      };

    case "task_spawned": {
      if (state.tasks[event.task_id]) return state;
      const newTask: Task = {
        id: event.task_id,
        label: event.label,
        agent: event.agent,
        status: "running",
        toolCalls: [],
        outputs: [],
        dependencies: event.depends_on,
        parallelGroup: event.parallel_group,
        retries: 0,
        error: null,
        reason: null,
        message: null,
      };

      return {
        ...state,
        tasks: { ...state.tasks, [event.task_id]: newTask },
        taskOrder: [...state.taskOrder, event.task_id],
      };
    }

    case "tool_call": {
      const task = state.tasks[event.task_id];
      if (!task) return state;
      const callId = event.call_id ?? `${event.task_id}-call-${task.toolCalls.length + 1}`;
      if (task.toolCalls.some((call) => call.id === callId)) return state;

      return {
        ...state,
        tasks: {
          ...state.tasks,
          [event.task_id]: {
            ...task,
            toolCalls: [...task.toolCalls, {
              id: callId,
              tool: event.tool,
              input: event.input_summary,
              status: "running",
            }],
          },
        },
      };
    }

    case "tool_result": {
      const task = state.tasks[event.task_id];
      if (!task) return state;
      const index = event.call_id
        ? task.toolCalls.findIndex((call) => call.id === event.call_id)
        : [...task.toolCalls].map((call) => call.tool === event.tool && call.status === "running").lastIndexOf(true);
      if (index < 0) return state;

      const updatedCalls = task.toolCalls.map((call, i) =>
        i === index
          ? { ...call, output: event.output_summary, status: "complete" as const }
          : call,
      );
      return {
        ...state,
        tasks: { ...state.tasks, [event.task_id]: { ...task, toolCalls: updatedCalls } },
      };
    }

    case "partial_output": {
      const task = state.tasks[event.task_id];
      if (!task) return state;
      return {
        ...state,
        tasks: {
          ...state.tasks,
          [event.task_id]: {
            ...task,
            outputs: [...task.outputs, {
              content: event.content,
              isFinal: event.is_final,
              qualityScore: event.quality_score,
            }],
          },
        },
      };
    }

    case "task_update": {
      const task = state.tasks[event.task_id];
      if (!task) return state;
      const isRetry = event.status === "running" && task.status === "failed";
      return {
        ...state,
        tasks: {
          ...state.tasks,
          [event.task_id]: {
            ...task,
            status: event.status,
            error: event.error ?? (event.status === "running" ? null : task.error),
            reason: event.reason ?? task.reason,
            message: event.message ?? task.message,
            retries: isRetry ? task.retries + 1 : task.retries,
          },
        },
      };
    }

    case "agent_thought":
      return {
        ...state,
        agentThoughts: [...state.agentThoughts, {
          taskId: event.task_id,
          thought: event.thought,
          timestamp: event.timestamp,
        }],
      };

    case "run_complete":
      return { ...state, status: "complete", finalOutput: event.output, error: null };

    case "run_error":
      return { ...state, status: "failed", error: event.message };

    default:
      return state;
  }
}
