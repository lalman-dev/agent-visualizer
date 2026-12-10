import test from 'node:test';
import assert from 'node:assert/strict';
import { executeWorkflow, workflowRegistry, toolRegistry } from './engine.mjs';

test('research_brief runs parallel workers before synthesis and completes', async () => {
  const events = [];
  const result = await executeWorkflow({
    runId: 'run_test',
    query: 'Compare agent orchestration patterns',
    emit: async (entry) => { events.push(entry); },
  });
  assert.equal(result.status, 'complete');
  assert.equal(events[0].type, 'run_started');
  assert.equal(events.at(-1).type, 'run_complete');
  assert.deepEqual(events.filter((entry) => entry.type === 'task_spawned').map((entry) => entry.task_id), ['analysis', 'evidence', 'synthesis']);
  const synthesisSpawn = events.findIndex((entry) => entry.type === 'task_spawned' && entry.task_id === 'synthesis');
  const workerCompletions = events.filter((entry) => entry.type === 'task_update' && entry.status === 'complete' && ['analysis', 'evidence'].includes(entry.task_id));
  assert.equal(workerCompletions.length, 2);
  assert.ok(workerCompletions.every((entry) => events.indexOf(entry) < synthesisSpawn));
});

test('unknown workflow is rejected before execution', async () => {
  await assert.rejects(() => executeWorkflow({ runId: 'run_test', query: 'x', workflowId: 'missing', emit: async () => {} }), /Unknown workflow/);
});

test('workflow and tool registries expose the local runtime contract', () => {
  assert.ok(workflowRegistry.has('research_brief'));
  assert.deepEqual([...toolRegistry.keys()], ['query_analyzer', 'evidence_builder', 'report_synthesizer']);
});
