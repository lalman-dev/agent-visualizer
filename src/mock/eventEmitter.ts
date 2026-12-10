import type { Event } from "../state/types";

type Listener = (event: Event) => void;

/**
 * Deterministic event playback. Event timestamps define the timeline;
 * wall-clock timers only control how quickly that timeline is traversed.
 */
export class MockEventEmitter {
  private readonly events: readonly Event[];
  private readonly listeners = new Set<Listener>();
  private cursor = 0;
  private timer: number | null = null;
  private playing = false;
  private speed = 1;
  private remainingMs = 0;
  private lastScheduledAt = 0;

  constructor(events: readonly Event[]) {
    this.events = [...events].sort((a, b) => a.timestamp - b.timestamp);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSnapshot() {
    return {
      playing: this.playing,
      speed: this.speed,
      cursor: this.cursor,
      total: this.events.length,
      complete: this.cursor >= this.events.length,
    };
  }

  start() {
    if (this.playing || this.cursor >= this.events.length) return;
    this.playing = true;
    this.scheduleNext();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
      this.remainingMs = Math.max(0, this.remainingMs - (performance.now() - this.lastScheduledAt));
    }
  }

  setSpeed(speed: number) {
    this.speed = Math.min(4, Math.max(0.25, speed));
    if (this.playing) {
      this.pause();
      this.start();
    }
  }

  step() {
    this.pause();
    this.emitNext();
  }

  stop() {
    this.pause();
    this.cursor = 0;
    this.remainingMs = 0;
  }

  private scheduleNext() {
    if (!this.playing || this.cursor >= this.events.length) {
      this.playing = false;
      return;
    }

    const current = this.events[this.cursor];
    const previous = this.events[this.cursor - 1];
    const timelineDelta = previous
      ? Math.max(0, current.timestamp - previous.timestamp)
      : 0;
    const delay = this.remainingMs || timelineDelta / this.speed;
    this.remainingMs = delay;
    this.lastScheduledAt = performance.now();

    this.timer = window.setTimeout(() => {
      this.timer = null;
      this.remainingMs = 0;
      this.emitNext();
      this.scheduleNext();
    }, delay);
  }

  private emitNext() {
    const event = this.events[this.cursor];
    if (!event) {
      this.playing = false;
      return;
    }
    this.cursor += 1;
    this.listeners.forEach((listener) => listener(event));
  }
}
