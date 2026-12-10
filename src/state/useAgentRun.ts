import { useCallback, useEffect, useRef, useReducer, useState } from "react";
import { reducer, initialState } from "./reducer";
import type { Event } from "./types";
import { MockEventEmitter } from "../mock/eventEmitter";

export function useAgentRun(events: readonly Event[]) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const emitterRef = useRef<MockEventEmitter | null>(null);
  const [playback, setPlayback] = useState({
    playing: false,
    speed: 1,
    cursor: 0,
    total: events.length,
    complete: false,
  });

  useEffect(() => {
    const emitter = new MockEventEmitter(events);
    emitterRef.current = emitter;
    const unsubscribe = emitter.subscribe((event) => {
      dispatch(event);
      const snapshot = emitter.getSnapshot();
      setPlayback({ ...snapshot, playing: snapshot.complete ? false : snapshot.playing });
    });

    emitter.start();

    return () => {
      unsubscribe();
      emitter.stop();
      emitterRef.current = null;
    };
  }, [events]);

  const play = useCallback(() => {
    emitterRef.current?.start();
    if (emitterRef.current) setPlayback(emitterRef.current.getSnapshot());
  }, []);

  const pause = useCallback(() => {
    emitterRef.current?.pause();
    if (emitterRef.current) setPlayback(emitterRef.current.getSnapshot());
  }, []);

  const step = useCallback(() => {
    emitterRef.current?.step();
    if (emitterRef.current) setPlayback(emitterRef.current.getSnapshot());
  }, []);

  const setSpeed = useCallback((speed: number) => {
    emitterRef.current?.setSpeed(speed);
    if (emitterRef.current) setPlayback(emitterRef.current.getSnapshot());
  }, []);

  return { ...state, events: [...events].sort((a, b) => a.timestamp - b.timestamp), playback, controls: { play, pause, step, setSpeed } };
}
