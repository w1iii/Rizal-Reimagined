import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { journeySchema } from '@rizal/contracts';
import {
  dwellMs,
  eventForPlace,
  filterEvents,
  fromSearch,
  indexJourney,
  initialJourneyState,
  journeyReducer,
  placesFor,
  toSearch,
  visibleSegments,
} from './journey';

const journey = journeySchema.parse(JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../public/content/v1/journey.json'), 'utf8')).data);
const idx = indexJourney(journey);
const reduce = journeyReducer(idx);
const start = reduce(initialJourneyState, { type: 'hydrate', params: { event: null, period: null, region: null, view: null } });

describe('journey reducer', () => {
  it('hydrates to the first event in deterministic order', () => {
    expect(start.selectedEventId).toBe('birth-in-calamba');
    expect(filterEvents(idx, null, null).map((e) => e.order)).toEqual([...journey.events.map((e) => e.order)].sort((a, b) => a - b));
  });

  it('a filter excluding the selection pauses playback and selects the first remaining event', () => {
    const playing = reduce(start, { type: 'play' });
    expect(playing.status).toBe('playing');
    const filtered = reduce(playing, { type: 'setRegion', region: 'americas' });
    expect(filtered.status).toBe('paused');
    expect(filtered.selectedEventId).toBe('san-francisco-1888');
    expect(filtered.announcement).toMatch(/paused/i);
  });

  it('an empty filter result clears the selection and explains recovery', () => {
    const s = reduce(reduce(start, { type: 'setRegion', region: 'americas' }), { type: 'setPeriod', period: 'dapitan-exile' });
    expect(s.selectedEventId).toBeNull();
    expect(s.announcement).toMatch(/Clear filters/);
    expect(reduce(s, { type: 'clearFilters' }).selectedEventId).toBe('birth-in-calamba');
  });

  it('manual selection during playback pauses; playback selection does not', () => {
    const playing = reduce(start, { type: 'play' });
    expect(reduce(playing, { type: 'select', id: 'japan-1888', source: 'playback' }).status).toBe('playing');
    const manual = reduce(playing, { type: 'select', id: 'japan-1888', source: 'user' });
    expect(manual.status).toBe('paused');
    expect(manual.history).toBe('push');
  });

  it('deep links to hidden events clear incompatible filters with an announcement', () => {
    const s = reduce(start, { type: 'hydrate', params: { event: 'japan-1888', period: 'dapitan-exile', region: null, view: null } });
    expect(s.selectedEventId).toBe('japan-1888');
    expect(s.period).toBeNull();
    expect(s.announcement).toMatch(/Filters cleared/);
    expect(s.history).toBe('none');
  });

  it('unknown event links recover informatively', () => {
    const s = reduce(start, { type: 'hydrate', params: { event: 'not-an-event', period: null, region: null, view: null } });
    expect(s.unknownEventLink).toBe('not-an-event');
    expect(s.selectedEventId).toBe('birth-in-calamba');
  });

  it('play after completion restarts from the first filtered event', () => {
    const done = reduce({ ...start, selectedEventId: 'execution-bagumbayan' }, { type: 'complete' });
    expect(reduce(done, { type: 'play' }).selectedEventId).toBe('birth-in-calamba');
  });

  it('steps through the filtered list without leaving it', () => {
    const s = reduce(start, { type: 'setRegion', region: 'americas' });
    const next = reduce(s, { type: 'step', direction: 1 });
    expect(next.selectedEventId).toBe('crossing-america-1888');
    expect(reduce(next, { type: 'step', direction: 1 }).selectedEventId).toBe('crossing-america-1888');
  });
});

describe('selectors', () => {
  it('never draws a segment that bypasses a filtered-out stop', () => {
    const europe = filterEvents(idx, null, 'europe');
    const segs = visibleSegments(journey.segments, europe);
    const ids = new Set(europe.map((e) => e.id));
    for (const s of segs) expect(ids.has(s.fromEventId) && ids.has(s.toEventId)).toBe(true);
    expect(segs.some((s) => s.id === 'singapore-to-barcelona-1882')).toBe(false);
  });

  it('groups repeated visits into one place and keeps a matching current event', () => {
    const places = placesFor(idx, filterEvents(idx, null, null));
    const manila = places.find((p) => p.location.id === 'manila')!;
    expect(manila.eventIds.length).toBeGreaterThan(3);
    expect(eventForPlace(manila, 'court-martial-1896')).toBe('court-martial-1896');
    expect(eventForPlace(manila, 'japan-1888')).toBe(manila.eventIds[0]);
    expect(places.some((p) => p.location.id === null)).toBe(false);
  });

  it('round-trips and sanitizes URL state', () => {
    const s = { ...start, selectedEventId: 'japan-1888', region: 'asia' as const, view: 'list' as const };
    expect(fromSearch(new URLSearchParams(toSearch(s)))).toEqual({ event: 'japan-1888', period: null, region: 'asia', view: 'list' });
    expect(fromSearch(new URLSearchParams('event=<script>&region=../x')).event).toBeNull();
  });

  it('dwell is clamped to 8–20 seconds and divided by speed', () => {
    expect(dwellMs('one two', 1)).toBe(8000);
    expect(dwellMs(Array(200).fill('w').join(' '), 1)).toBe(20000);
    expect(dwellMs('one two', 2)).toBe(4000);
  });
});
