import { bigint, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const runs = pgTable("flux_runs", {
  id: text("id").primaryKey(),
  projectId: text("project_id").notNull().default("local"),
  query: text("query").notNull(),
  status: text("status").notNull().default("running"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  lastSequence: bigint("last_sequence", { mode: "number" }).notNull().default(0),
});

export const events = pgTable("flux_events", {
  eventId: text("event_id").primaryKey(),
  runId: text("run_id").notNull().references(() => runs.id, { onDelete: "cascade" }),
  sequence: bigint("sequence", { mode: "number" }).notNull(),
  schemaVersion: integer("schema_version").notNull().default(1),
  eventType: text("event_type").notNull(),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  ingestedAt: timestamp("ingested_at", { withTimezone: true }).notNull().defaultNow(),
  payload: jsonb("payload").notNull(),
}, (table) => [uniqueIndex("flux_events_run_sequence_idx").on(table.runId, table.sequence)]);
