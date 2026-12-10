import { useEffect, useRef, useState } from "react";
import { fluxApi, type PersistedEvent, type PersistedRun } from "../api/client";
import type { Event } from "../state/types";

interface Props {
  events: readonly Event[];
}

export function PersistenceConsole({ events }: Props) {
  const [apiStatus, setApiStatus] = useState<"checking" | "online" | "offline">(
    "checking",
  );
  const [runs, setRuns] = useState<PersistedRun[]>([]);
  const [selectedRun, setSelectedRun] = useState("");
  const [storedEvents, setStoredEvents] = useState<PersistedEvent[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [message, setMessage] = useState(
    "Connect to the local API to persist this demo run.",
  );
  const sourceRef = useRef<EventSource | null>(null);

  const refreshRuns = async () => {
    const result = await fluxApi.getRuns();
    setRuns(result.runs);
    if (!selectedRun && result.runs[0]) setSelectedRun(result.runs[0].id);
  };

  useEffect(() => {
    let active = true;
    fluxApi
      .health()
      .then(async () => {
        if (!active) return;
        setApiStatus("online");
        const refreshed = await fluxApi.getRuns();
        setRuns(refreshed.runs);
      })
      .catch(() => {
        if (active) setApiStatus("offline");
      });
    return () => {
      active = false;
      sourceRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!selectedRun || apiStatus !== "online") return;
    let active = true;
    fluxApi
      .getEvents(selectedRun)
      .then((result) => {
        if (active) setStoredEvents(result.events);
      })
      .catch((error: unknown) =>
        setMessage(
          error instanceof Error ? error.message : "Could not load events",
        ),
      );
    return () => {
      active = false;
    };
  }, [selectedRun, apiStatus]);

  const persistDemo = async () => {
    try {
      const created = await fluxApi.createRun(
        "FLUX sample execution persisted from the observability workspace",
      );
      const result = await fluxApi.ingestEvents(created.run.id, events);
      setSelectedRun(created.run.id);
      await refreshRuns();
      setMessage(
        `Persisted ${result.accepted} events (${result.duplicates} duplicate retries ignored).`,
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Persistence failed");
    }
  };

  const toggleStream = () => {
    if (sourceRef.current) {
      sourceRef.current.close();
      sourceRef.current = null;
      setStreaming(false);
      return;
    }
    if (!selectedRun) return;
    const cursor = storedEvents.reduce(
      (max, event) => Math.max(max, event.sequence),
      0,
    );
    const source = new EventSource(fluxApi.streamUrl(selectedRun, cursor));
    source.onmessage = (messageEvent) => {
      const incoming = JSON.parse(messageEvent.data) as PersistedEvent;
      setStoredEvents((current) =>
        current.some((item) => item.event_id === incoming.event_id)
          ? current
          : [...current, incoming].sort((a, b) => a.sequence - b.sequence),
      );
    };
    source.onopen = () => {
      setStreaming(true);
      setMessage(
        "Live stream connected. New persisted events will appear here.",
      );
    };
    source.onerror = () => {
      setStreaming(false);
      setMessage("Stream disconnected; EventSource will attempt to reconnect.");
    };
    sourceRef.current = source;
  };

  return (
    <section className="panel persistence-panel">
      <div className="panel-heading">
        <div>
          <div className="section-eyebrow">SPRINT 04 · DATA PLANE</div>
          <h3>Event persistence</h3>
        </div>
        <span className={`api-status api-${apiStatus}`}>
          <i />
          {apiStatus === "online"
            ? "API ONLINE"
            : apiStatus === "offline"
              ? "API OFFLINE"
              : "CONNECTING"}
        </span>
      </div>
      <div className="persistence-controls">
        <button
          className="primary-control"
          onClick={persistDemo}
          disabled={apiStatus !== "online"}
        >
          Persist current demo run
        </button>
        <label className="speed-control">
          Stored run
          <select
            value={selectedRun}
            onChange={(event) => setSelectedRun(event.target.value)}
            disabled={!runs.length}
          >
            <option value="">Select a run</option>
            {runs.map((run) => (
              <option key={run.id} value={run.id}>
                {run.id} · {run.query.slice(0, 38)}
              </option>
            ))}
          </select>
        </label>
        <button
          className="secondary-control"
          onClick={toggleStream}
          disabled={!selectedRun || apiStatus !== "online"}
        >
          {streaming ? "Disconnect stream" : "Connect live stream"}
        </button>
      </div>
      <div className="persistence-stats">
        <div>
          <strong>{runs.length}</strong>
          <span>Stored runs</span>
        </div>
        <div>
          <strong>{storedEvents.length}</strong>
          <span>Loaded events</span>
        </div>
        <div>
          <strong>{storedEvents.at(-1)?.sequence ?? 0}</strong>
          <span>Last sequence</span>
        </div>
        <p>{message}</p>
      </div>
      <div className="persisted-event-list">
        {storedEvents
          .slice(-5)
          .reverse()
          .map((event) => (
            <div key={event.event_id}>
              <code>#{event.sequence}</code>
              <strong>{event.event_type.replaceAll("_", " ")}</strong>
              <time>{new Date(event.occurred_at).toLocaleTimeString()}</time>
            </div>
          ))}
        {!storedEvents.length && (
          <span className="muted-note">
            Select a stored run to inspect its durable event history.
          </span>
        )}
      </div>
    </section>
  );
}
