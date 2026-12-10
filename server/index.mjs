import Fastify from 'fastify';
import cors from '@fastify/cors';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { z } from 'zod';
import { executeWorkflow, workflowRegistry } from './runtime/engine.mjs';

const app = Fastify({ logger: true, bodyLimit: 1_048_576 });
await app.register(cors, { origin: process.env.CORS_ORIGIN?.split(',') ?? true });
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool); // Drizzle is the database integration boundary; transactional writes use pg for explicit row locking.
void db;

const eventPayload = z.object({
  type: z.string().min(1).max(100),
  timestamp: z.number().int().nonnegative(),
}).passthrough();
const createRunSchema = z.object({ id: z.string().min(1).max(128).optional(), query: z.string().min(1).max(10000), project_id: z.string().default('local') });
const ingestSchema = z.object({ events: z.array(eventPayload).min(1).max(1000) });
const subscribers = new Map();
const activeRuns = new Map();
const publish = (runId, envelope) => {
  const clients = subscribers.get(runId);
  if (!clients) return;
  const frame = `id: ${envelope.sequence}\ndata: ${JSON.stringify(envelope)}\n\n`;
  for (const reply of clients) reply.raw.write(frame);
};

app.get('/health', async () => ({ status: 'ok', service: 'flux-api', database: 'postgres' }));

const runtimeRequestSchema = z.object({
  query: z.string().min(1).max(10000),
  project_id: z.string().min(1).max(128).default('local'),
  workflow_id: z.string().default('research_brief'),
  timeout_ms: z.number().int().min(100).max(60000).default(8000),
  max_retries: z.number().int().min(0).max(3).default(1),
});

async function persistRuntimeEvent(runId, payload) {
  const client = await pool.connect();
  let row;
  try {
    await client.query('BEGIN');
    const run = await client.query('SELECT last_sequence FROM flux_runs WHERE id = $1 FOR UPDATE', [runId]);
    if (!run.rowCount) throw new Error(`Run not found: ${runId}`);
    const sequence = Number(run.rows[0].last_sequence) + 1;
    const eventId = `${runId}:${randomUUID()}`;
    const result = await client.query(
      `INSERT INTO flux_events (event_id, run_id, sequence, schema_version, event_type, occurred_at, payload)
       VALUES ($1,$2,$3,1,$4,to_timestamp($5 / 1000.0),$6::jsonb)
       RETURNING event_id, run_id, sequence, schema_version, event_type, occurred_at, ingested_at, payload`,
      [eventId, runId, sequence, payload.type, payload.timestamp, JSON.stringify({ ...payload, event_id: eventId, schema_version: 1 })],
    );
    const status = payload.type === 'run_complete' ? 'complete'
      : payload.type === 'run_error' ? (payload.cancelled ? 'cancelled' : 'failed') : null;
    await client.query(
      'UPDATE flux_runs SET last_sequence = $2, status = COALESCE($3, status), updated_at = now() WHERE id = $1',
      [runId, sequence, status],
    );
    row = result.rows[0];
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
  publish(runId, toEnvelope(row));
}

app.get('/v1/runtime/workflows', async () => ({
  workflows: [...workflowRegistry.values()].map(({ id, name, description, tasks }) => ({
    id, name, description, tasks: tasks.map(({ id: taskId, label, agent, tool, dependsOn = [] }) => ({ id: taskId, label, agent, tool, depends_on: dependsOn })),
  })),
  tools: ['query_analyzer', 'evidence_builder', 'report_synthesizer'],
}));

app.post('/v1/runtime/execute', async (request, reply) => {
  const parsed = runtimeRequestSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: 'invalid_runtime_request', details: parsed.error.flatten() });
  if (!workflowRegistry.has(parsed.data.workflow_id)) return reply.code(400).send({ error: 'unknown_workflow', workflow_id: parsed.data.workflow_id });
  const runId = `run_${randomUUID()}`;
  await pool.query(
    'INSERT INTO flux_runs (id, project_id, query, status) VALUES ($1,$2,$3,$4)',
    [runId, parsed.data.project_id, parsed.data.query, 'running'],
  );
  const controller = new AbortController();
  activeRuns.set(runId, controller);
  void executeWorkflow({
    runId, query: parsed.data.query, workflowId: parsed.data.workflow_id,
    timeoutMs: parsed.data.timeout_ms, maxRetries: parsed.data.max_retries,
    signal: controller.signal,
    emit: (payload) => persistRuntimeEvent(runId, payload),
  }).catch((error) => request.log.error({ err: error, runId }, 'Runtime execution failed'))
    .finally(() => activeRuns.delete(runId));
  return reply.code(202).send({ run_id: runId, status: 'running', workflow_id: parsed.data.workflow_id });
});

app.post('/v1/runs/:runId/cancel', async (request, reply) => {
  const { runId } = request.params;
  const controller = activeRuns.get(runId);
  if (!controller) {
    const run = await pool.query('SELECT status FROM flux_runs WHERE id = $1', [runId]);
    if (!run.rowCount) return reply.code(404).send({ error: 'run_not_found' });
    return reply.code(409).send({ error: 'run_not_active', status: run.rows[0].status });
  }
  controller.abort();
  return reply.code(202).send({ run_id: runId, status: 'cancellation_requested' });
});

app.post('/v1/runs', async (request, reply) => {
  const parsed = createRunSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: 'invalid_request', details: parsed.error.flatten() });
  const id = parsed.data.id ?? `run_${randomUUID()}`;
  const result = await pool.query(
    `INSERT INTO flux_runs (id, project_id, query) VALUES ($1,$2,$3) RETURNING *`,
    [id, parsed.data.project_id, parsed.data.query],
  );
  return reply.code(201).send({ run: result.rows[0] });
});

app.get('/v1/runs', async (request) => {
  const limit = Math.min(Math.max(Number(request.query?.limit ?? 50), 1), 100);
  const result = await pool.query('SELECT * FROM flux_runs ORDER BY created_at DESC LIMIT $1', [limit]);
  return { runs: result.rows };
});

app.get('/v1/runs/:runId', async (request, reply) => {
  const { runId } = request.params;
  const result = await pool.query('SELECT * FROM flux_runs WHERE id = $1', [runId]);
  if (!result.rowCount) return reply.code(404).send({ error: 'run_not_found' });
  return { run: result.rows[0] };
});

app.post('/v1/runs/:runId/events', async (request, reply) => {
  const { runId } = request.params;
  const parsed = ingestSchema.safeParse(request.body);
  if (!parsed.success) return reply.code(400).send({ error: 'invalid_events', details: parsed.error.flatten() });
  const client = await pool.connect();
  const inserted = [];
  try {
    await client.query('BEGIN');
    const run = await client.query('SELECT id FROM flux_runs WHERE id = $1 FOR UPDATE', [runId]);
    if (!run.rowCount) { await client.query('ROLLBACK'); return reply.code(404).send({ error: 'run_not_found' }); }
    let sequenceResult = await client.query('SELECT last_sequence FROM flux_runs WHERE id = $1', [runId]);
    let sequence = Number(sequenceResult.rows[0].last_sequence);
    for (const payload of parsed.data.events) {
      const eventId = typeof payload.event_id === 'string' ? payload.event_id : randomUUID();
      const existing = await client.query('SELECT event_id, run_id, sequence, schema_version, event_type, occurred_at, payload FROM flux_events WHERE event_id = $1', [eventId]);
      if (existing.rowCount) continue; // idempotent retries do not duplicate events
      sequence += 1;
      const result = await client.query(
        `INSERT INTO flux_events (event_id, run_id, sequence, schema_version, event_type, occurred_at, payload)
         VALUES ($1,$2,$3,$4,$5,to_timestamp($6 / 1000.0),$7::jsonb)
         RETURNING event_id, run_id, sequence, schema_version, event_type, occurred_at, ingested_at, payload`,
        [eventId, runId, sequence, Number(payload.schema_version ?? 1), payload.type, payload.timestamp, JSON.stringify(payload)],
      );
      inserted.push(result.rows[0]);
    }
    const terminal = [...parsed.data.events].reverse().find((event) => event.type === 'run_complete' || event.type === 'run_error');
    const nextStatus = terminal?.type === 'run_complete' ? 'complete' : terminal?.type === 'run_error' ? 'failed' : null;
    await client.query('UPDATE flux_runs SET last_sequence = $2, status = COALESCE($3, status), updated_at = now() WHERE id = $1', [runId, sequence, nextStatus]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
  for (const row of inserted) publish(runId, toEnvelope(row));
  return reply.code(202).send({ accepted: inserted.length, duplicates: parsed.data.events.length - inserted.length, events: inserted.map(toEnvelope) });
});

function toEnvelope(row) {
  return { event_id: row.event_id, run_id: row.run_id, sequence: Number(row.sequence), schema_version: row.schema_version, event_type: row.event_type, occurred_at: row.occurred_at, ingested_at: row.ingested_at, payload: row.payload };
}

app.get('/v1/runs/:runId/events', async (request, reply) => {
  const { runId } = request.params;
  const after = Math.max(Number(request.query?.after ?? 0), 0);
  const limit = Math.min(Math.max(Number(request.query?.limit ?? 200), 1), 1000);
  const exists = await pool.query('SELECT 1 FROM flux_runs WHERE id = $1', [runId]);
  if (!exists.rowCount) return reply.code(404).send({ error: 'run_not_found' });
  const result = await pool.query(
    `SELECT event_id, run_id, sequence, schema_version, event_type, occurred_at, ingested_at, payload
     FROM flux_events WHERE run_id = $1 AND sequence > $2 ORDER BY sequence ASC LIMIT $3`,
    [runId, after, limit],
  );
  return { events: result.rows.map(toEnvelope), next_cursor: result.rows.length ? Number(result.rows.at(-1).sequence) : after };
});

app.get('/v1/runs/:runId/stream', async (request, reply) => {
  const { runId } = request.params;
  const exists = await pool.query('SELECT 1 FROM flux_runs WHERE id = $1', [runId]);
  if (!exists.rowCount) return reply.code(404).send({ error: 'run_not_found' });
  const lastEventId = Math.max(Number(request.headers['last-event-id'] ?? request.query?.after ?? 0), 0);
  reply.raw.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  reply.hijack();
  // Subscribe before reading the backlog. A concurrent insert may be observed twice,
  // but the client deduplicates by event_id; this ordering prevents gaps during connect.
  const clients = subscribers.get(runId) ?? new Set();
  clients.add(reply);
  subscribers.set(runId, clients);
  const backlog = await pool.query(
    `SELECT event_id, run_id, sequence, schema_version, event_type, occurred_at, ingested_at, payload
     FROM flux_events WHERE run_id = $1 AND sequence > $2 ORDER BY sequence ASC`, [runId, lastEventId],
  );
  for (const row of backlog.rows) {
    const envelope = toEnvelope(row);
    reply.raw.write(`id: ${envelope.sequence}\ndata: ${JSON.stringify(envelope)}\n\n`);
  }
  const heartbeat = setInterval(() => reply.raw.write(': keep-alive\n\n'), 15000);
  request.raw.on('close', () => { clearInterval(heartbeat); clients.delete(reply); if (!clients.size) subscribers.delete(runId); });
});

app.setErrorHandler((error, request, reply) => {
  request.log.error(error);
  reply.code(500).send({ error: 'internal_error', message: process.env.NODE_ENV === 'production' ? 'Unexpected server error' : error.message });
});

const migrationPath = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations/0001_event_pipeline.sql');
await pool.query(await readFile(migrationPath, 'utf8'));
const port = Number(process.env.API_PORT ?? 8787);
await app.listen({ port, host: process.env.API_HOST ?? '0.0.0.0' });

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await app.close(); await pool.end(); process.exit(0); });
