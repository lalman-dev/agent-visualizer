# FLUX Build Notes — Sprint 0 / 1

## Implemented in this increment

- Replaced randomized fixture scheduling with timestamp-driven deterministic playback.
- Added pause, resume, single-event stepping, and playback speed controls.
- Made fixture timestamps stable across page reloads.
- Preserved the run failure message in application state and displayed it in the failure panel.
- Added optional tool-call IDs and improved fallback matching for concurrent calls to the same tool.
- Corrected task completion metrics to use the domain's `complete` status and added cancelled/running counts.
- Replaced untyped citation arrays with a `Citation` interface.
- Renamed the visible product identity to FLUX.
- Added initial architecture, product specification, and implementation plan documents.

## Known limitations

- The current simulator is still fixture-driven. It is not yet a live agent runtime.
- The event store, versioned event envelope, runtime validation, and automated test suite remain planned work.
- Playback controls currently support pause/resume/step/speed; seeking and export are not implemented yet.
- The simulation uses event timestamps for playback, while the run header uses a local wall-clock anchor for its elapsed label.

## Validation

A dependency installation was attempted, but package installation timed out in this environment. Consequently, `npm run build`, `npm run lint`, and browser verification could not be completed here. Run these commands locally after extracting the project:

```bash
npm ci
npm run check
npm run dev
```
