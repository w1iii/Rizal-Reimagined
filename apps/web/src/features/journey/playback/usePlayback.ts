import { useEffect, useRef, type Dispatch, type RefObject } from 'react';
import type { EventSummary, Segment } from '@rizal/contracts';
import type { AtlasHandle } from '../map/AtlasMap';
import { dwellMs, type JourneyAction, type JourneyState } from '../state/journey';

const TRANSIT_MS = 1600;

interface Stage {
  kind: 'transit' | 'reading';
  eventId: string; // reading: the event being read; transit: the destination
  fromId?: string;
  segment?: Segment | null;
  total: number;
  remaining: number;
  startedAt: number;
}

export interface PlaybackProgress {
  /** 0..1 progress of the current stage, for the progress bar (read imperatively). */
  stageRef: RefObject<Stage | null>;
}

/**
 * Single imperative scheduler for guided playback. Every timer, animation frame and camera
 * completion checks a generation token, so stale callbacks after pause, interruption, filter
 * change or unmount can never commit a selection.
 */
export function usePlayback({
  state,
  dispatch,
  events,
  segments,
  mapRef,
  reducedMotion,
}: {
  state: JourneyState;
  dispatch: Dispatch<JourneyAction>;
  events: EventSummary[];
  segments: Segment[];
  mapRef: RefObject<AtlasHandle | null>;
  reducedMotion: boolean;
}): PlaybackProgress {
  const gen = useRef(0);
  const timer = useRef<number | null>(null);
  const frame = useRef<number | null>(null);
  const stage = useRef<Stage | null>(null);
  const expectedSelection = useRef<string | null>(null);
  const live = useRef({ events, segments, speed: state.speed, reducedMotion });
  live.current = { events, segments, speed: state.speed, reducedMotion };

  const clearHandles = () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    timer.current = null;
    frame.current = null;
  };

  const halt = () => {
    gen.current++;
    clearHandles();
    mapRef.current?.stop();
  };

  function commit(id: string) {
    expectedSelection.current = id;
    dispatch({ type: 'select', id, source: 'playback' });
  }

  function read(eventId: string, remaining: number, total: number, g: number) {
    stage.current = { kind: 'reading', eventId, total, remaining, startedAt: performance.now() };
    timer.current = window.setTimeout(() => {
      if (g !== gen.current) return;
      advance(eventId, g);
    }, remaining);
  }

  function advance(fromId: string, g: number) {
    const list = live.current.events;
    const i = list.findIndex((e) => e.id === fromId);
    const next = i >= 0 ? list[i + 1] : list[0];
    if (!next) {
      stage.current = null;
      dispatch({ type: 'complete' });
      return;
    }
    // Draw only an evidenced connection between these two consecutive events; never invent one.
    const seg = live.current.segments.find((s) => s.fromEventId === fromId && s.toEventId === next.id) ?? null;
    const total = TRANSIT_MS / live.current.speed;
    transit(fromId, next.id, seg, total, total, g);
  }

  function transit(fromId: string, toId: string, seg: Segment | null, remaining: number, total: number, g: number) {
    const map = mapRef.current;
    const toEvent = live.current.events.find((e) => e.id === toId);
    const finish = () => {
      if (g !== gen.current) return;
      map?.setActiveRoute(seg, 1);
      commit(toId);
      const d = dwellMs(toEvent?.summary ?? '', live.current.speed);
      read(toId, d, d, g);
    };
    if (!seg || live.current.reducedMotion) {
      // Reduced motion: discrete advance, no animated camera or progressive route.
      if (toEvent?.locationId) void map?.focusPlace(toEvent.locationId, false);
      finish();
      return;
    }
    stage.current = { kind: 'transit', eventId: toId, fromId, segment: seg, total, remaining, startedAt: performance.now() };
    void map?.frameSegment(seg, true, Math.min(1400, total));
    const startProgress = 1 - remaining / total;
    const t0 = performance.now();
    const step = (now: number) => {
      if (g !== gen.current) return;
      if (live.current.reducedMotion) return finish(); // preference changed mid-transit
      const p = Math.min(1, startProgress + (now - t0) / total);
      map?.setActiveRoute(seg, p); // imperative: no React state per frame
      if (stage.current) stage.current.remaining = (1 - p) * total;
      if (p >= 1) return finish();
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }

  // React to status changes: start, resume with remaining time, or pause preserving the stage.
  useEffect(() => {
    if (state.status === 'playing') {
      halt();
      const g = gen.current;
      const s = stage.current;
      if (s && s.kind === 'transit' && s.fromId) {
        transit(s.fromId, s.eventId, s.segment ?? null, s.remaining, s.total, g);
      } else if (s && s.kind === 'reading' && s.eventId === state.selectedEventId) {
        read(s.eventId, s.remaining, s.total, g);
      } else if (state.selectedEventId) {
        const ev = live.current.events.find((e) => e.id === state.selectedEventId);
        expectedSelection.current = state.selectedEventId;
        if (ev?.locationId) void mapRef.current?.focusPlace(ev.locationId, !live.current.reducedMotion, 900);
        const d = dwellMs(ev?.summary ?? '', live.current.speed);
        read(state.selectedEventId, d, d, g);
      }
      return;
    }
    // Not playing: record remaining reading time, cancel everything.
    const s = stage.current;
    if (s?.kind === 'reading') s.remaining = Math.max(0, s.remaining - (performance.now() - s.startedAt));
    halt();
    if (state.status === 'idle' || state.status === 'completed') stage.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.status]);

  // A selection the controller did not make (user, URL, filter) discards the prior stage.
  useEffect(() => {
    if (state.selectedEventId !== expectedSelection.current) {
      stage.current = null;
      expectedSelection.current = state.selectedEventId;
    }
  }, [state.selectedEventId]);

  // Pause when the tab is hidden; never catch up in the background.
  useEffect(() => {
    const onVis = () => {
      if (document.hidden) dispatch({ type: 'pause', reason: 'tab hidden' });
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [dispatch]);

  // Unmount: cancel everything.
  useEffect(
    () => () => {
      gen.current++;
      clearHandles();
    },
    [],
  );

  return { stageRef: stage };
}
