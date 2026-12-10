import { randomUUID } from 'node:crypto';

const now = () => Date.now();
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Deterministic local tools. Provider-backed tools are intentionally added in Sprint 06. */
export const toolRegistry = new Map([
  ['query_analyzer', async ({ query }) => ({
    topic: query.trim(),
    terms: query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).slice(0, 8),
    character_count: query.length,
  })],
  ['evidence_builder', async ({ query }) => ({
    observations: [
      `The request focuses on: ${query.trim()}`,
      `The query contains ${query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).length} searchable terms.`,
      'No external sources were accessed by this local runtime.',
    ],
  })],
  ['report_synthesizer', async ({ analysis, evidence }) => ({
    summary: `Local workflow completed for “${analysis.topic}”. ${evidence.observations.length} observations were assembled.`,
    observations: evidence.observations,
    citations: [],
  })],
]);

export const workflowRegistry = new Map([
  ['research_brief', {
    id: 'research_brief',
    name: 'Research brief',
    description: 'A local coordinator workflow with parallel analysis and evidence workers, followed by synthesis.',
    tasks: [
      { id: 'analysis', label: 'Analyze request', agent: 'analyst', tool: 'query_analyzer', group: 'prepare', input: ({ query }) => ({ query }) },
      { id: 'evidence', label: 'Build evidence outline', agent: 'researcher', tool: 'evidence_builder', group: 'prepare', input: ({ query }) => ({ query }) },
      { id: 'synthesis', label: 'Synthesize report', agent: 'coordinator', tool: 'report_synthesizer', dependsOn: ['analysis', 'evidence'], input: ({ query, outputs }) => ({ query, analysis: outputs.analysis, evidence: outputs.evidence }) },
    ],
  }],
]);

function event(type, runId, payload = {}) {
  return { type, run_id: runId, timestamp: now(), ...payload };
}

function withTimeout(promise, timeoutMs, taskId) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Task ${taskId} timed out after ${timeoutMs}ms`)), timeoutMs); }),
  ]).finally(() => clearTimeout(timer));
}

/** Execute one workflow using bounded parallel groups, retries, timeouts and cooperative cancellation. */
export async function executeWorkflow({ runId, query, workflowId = 'research_brief', emit, signal, timeoutMs = 8000, maxRetries = 1 }) {
  const workflow = workflowRegistry.get(workflowId);
  if (!workflow) throw new Error(`Unknown workflow: ${workflowId}`);
  const startedAt = now();
  const outputs = {};
  let completed = 0;
  const checkCancelled = () => { if (signal?.aborted) throw new Error('Run cancelled'); };
  const emitEvent = async (type, payload = {}) => emit(event(type, runId, payload));

  await emitEvent('run_started', { query, workflow_id: workflow.id, runtime: 'local' });
  await emitEvent('agent_thought', { task_id: null, thought: `Coordinator selected workflow: ${workflow.name}` });

  const runTask = async (task) => {
    checkCancelled();
    await emitEvent('task_spawned', {
      task_id: task.id, label: task.label, agent: task.agent,
      depends_on: task.dependsOn ?? [], parallel_group: task.group ?? null,
      spawned_by: 'coordinator',
    });
    await emitEvent('task_update', { task_id: task.id, status: 'running' });
    const tool = toolRegistry.get(task.tool);
    if (!tool) throw new Error(`Tool not registered: ${task.tool}`);
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      checkCancelled();
      const callId = randomUUID();
      const input = task.input({ query, outputs });
      await emitEvent('tool_call', { task_id: task.id, tool: task.tool, call_id: callId, input_summary: JSON.stringify(input).slice(0, 240), attempt });
      try {
        const result = await withTimeout(Promise.resolve().then(() => tool(input, { signal, taskId: task.id })), timeoutMs, task.id);
        checkCancelled();
        outputs[task.id] = result;
        await emitEvent('tool_result', { task_id: task.id, tool: task.tool, call_id: callId, output_summary: JSON.stringify(result).slice(0, 500), attempt });
        await emitEvent('partial_output', { task_id: task.id, content: JSON.stringify(result), is_final: true, quality_score: null });
        await emitEvent('task_update', { task_id: task.id, status: 'complete' });
        completed += 1;
        return result;
      } catch (error) {
        lastError = error;
        if (signal?.aborted) throw new Error('Run cancelled');
        if (attempt < maxRetries) {
          await emitEvent('task_update', { task_id: task.id, status: 'running', message: `Retrying attempt ${attempt + 2}/${maxRetries + 1}`, error: error.message });
          await sleep(Math.min(150 * (attempt + 1), 1000));
        }
      }
    }
    await emitEvent('task_update', { task_id: task.id, status: 'failed', error: lastError?.message ?? 'Task failed' });
    throw lastError ?? new Error(`Task ${task.id} failed`);
  };

  try {
    const parallel = workflow.tasks.filter((task) => task.group === 'prepare');
    const parallelResults = await Promise.allSettled(parallel.map(runTask));
    const parallelFailure = parallelResults.find((result) => result.status === 'rejected');
    if (parallelFailure) throw parallelFailure.reason;
    for (const task of workflow.tasks.filter((item) => item.group !== 'prepare')) {
      checkCancelled();
      await runTask(task);
    }
    const final = outputs.synthesis ?? outputs[workflow.tasks.at(-1)?.id];
    await emitEvent('run_complete', {
      status: 'complete', task_count: completed, duration_ms: now() - startedAt,
      output: { summary: final?.summary ?? 'Workflow completed.', citations: final?.citations ?? [], observations: final?.observations ?? [] },
    });
    return { status: 'complete', output: final };
  } catch (error) {
    const cancelled = signal?.aborted || error.message === 'Run cancelled';
    await emitEvent(cancelled ? 'task_update' : 'run_error', cancelled
      ? { task_id: null, status: 'cancelled', reason: 'user_requested' }
      : { message: error.message });
    if (cancelled) await emitEvent('run_error', { message: 'Run cancelled', cancelled: true });
    return { status: cancelled ? 'cancelled' : 'failed', error: error.message };
  }
}
