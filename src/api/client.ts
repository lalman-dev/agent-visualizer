import type { Event } from "../state/types";

const API_BASE = import.meta.env.VITE_API_URL ?? "http://localhost:8787";

export interface PersistedEvent {
  event_id: string;
  run_id: string;
  sequence: number;
  schema_version: number;
  event_type: string;
  occurred_at: string;
  ingested_at: string;
  payload: Event;
}
export interface PersistedRun {
  id: string;
  project_id: string;
  query: string;
  status: string;
  created_at: string;
  updated_at: string;
  last_sequence: number;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(body.message ?? body.error ?? `API request failed (${response.status})`);
  }
  return response.json() as Promise<T>;
}

export const fluxApi = {
  health: () => request<{ status: string; service: string }>('/health'),
  createRun: (query: string) => request<{ run: PersistedRun }>('/v1/runs', { method: 'POST', body: JSON.stringify({ query }) }),
  ingestEvents: (runId: string, events: readonly Event[]) => request<{ accepted: number; duplicates: number }>(`/v1/runs/${encodeURIComponent(runId)}/events`, { method: 'POST', body: JSON.stringify({ events: events.map((event, index) => ({ ...event, event_id: `${runId}:${index}:${event.type}:${event.timestamp}`, schema_version: 1 })) }) }),
  getRuns: () => request<{ runs: PersistedRun[] }>('/v1/runs'),
  getEvents: (runId: string) => request<{ events: PersistedEvent[]; next_cursor: number }>(`/v1/runs/${encodeURIComponent(runId)}/events`),
  streamUrl: (runId: string, after = 0) => `${API_BASE}/v1/runs/${encodeURIComponent(runId)}/stream?after=${after}`,
};
