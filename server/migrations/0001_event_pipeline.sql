CREATE TABLE IF NOT EXISTS flux_runs (
  id text PRIMARY KEY,
  project_id text NOT NULL DEFAULT 'local',
  query text NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','complete','failed','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_sequence bigint NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS flux_events (
  event_id text PRIMARY KEY,
  run_id text NOT NULL REFERENCES flux_runs(id) ON DELETE CASCADE,
  sequence bigint NOT NULL,
  schema_version integer NOT NULL DEFAULT 1,
  event_type text NOT NULL,
  occurred_at timestamptz NOT NULL,
  ingested_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb NOT NULL,
  UNIQUE (run_id, sequence)
);
CREATE INDEX IF NOT EXISTS flux_events_run_sequence_idx ON flux_events (run_id, sequence);
CREATE INDEX IF NOT EXISTS flux_events_type_idx ON flux_events (event_type);
CREATE INDEX IF NOT EXISTS flux_events_occurred_at_idx ON flux_events (occurred_at DESC);
