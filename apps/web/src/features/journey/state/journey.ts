import type { EventSummary, Journey, Location, Region, Segment, Visit } from '@rizal/contracts';

export type Speed = 0.5 | 1 | 1.5 | 2;
export const SPEEDS: Speed[] = [0.5, 1, 1.5, 2];
export type PlaybackStatus = 'idle' | 'playing' | 'paused' | 'completed';
export type HistoryMode = 'push' | 'replace' | 'none';

/**
 * Authoritative journey state. Stores only the selected event id and filters; the selected
 * place, year, route and panel content are derived, which prevents map/timeline/panel loops.
 */
export interface JourneyState {
  selectedEventId: string | null;
  period: string | null;
  region: Region | null;
  view: 'map' | 'list';
  status: PlaybackStatus;
  speed: Speed;
  announcement: string;
  unknownEventLink: string | null;
  /** How the next URL write should be recorded; 'none' after hydrating from the URL. */
  history: HistoryMode;
}

export type JourneyAction =
  | { type: 'select'; id: string; source: 'user' | 'playback' }
  | { type: 'setPeriod'; period: string | null }
  | { type: 'setRegion'; region: Region | null }
  | { type: 'clearFilters' }
  | { type: 'setView'; view: 'map' | 'list' }
  | { type: 'hydrate'; params: UrlParams }
  | { type: 'play' }
  | { type: 'pause'; reason?: string }
  | { type: 'complete' }
  | { type: 'restart' }
  | { type: 'setSpeed'; speed: Speed }
  | { type: 'step'; direction: 1 | -1 };

export interface UrlParams {
  event: string | null;
  period: string | null;
  region: string | null;
  view: string | null;
}

export interface JourneyIndex {
  journey: Journey;
  eventById: Map<string, EventSummary>;
  locationById: Map<string, Location>;
}

export function indexJourney(journey: Journey): JourneyIndex {
  return {
    journey,
    eventById: new Map(journey.events.map((e) => [e.id, e])),
    locationById: new Map(journey.locations.map((l) => [l.id, l])),
  };
}

export const REGIONS: { id: Region; label: string }[] = [
  { id: 'philippines', label: 'Philippines' },
  { id: 'asia', label: 'Asia' },
  { id: 'europe', label: 'Europe' },
  { id: 'americas', label: 'Americas' },
];

export const initialJourneyState: JourneyState = {
  selectedEventId: null,
  period: null,
  region: null,
  view: 'map',
  status: 'idle',
  speed: 1,
  announcement: '',
  unknownEventLink: null,
  history: 'none',
};

/** One deterministic, filtered, ordered list drives map, timeline, list and playback. */
export function filterEvents(idx: JourneyIndex, period: string | null, region: Region | null): EventSummary[] {
  return idx.journey.events
    .filter((e) => (!period || e.periodIds.includes(period)) && (!region || (e.locationId !== null && idx.locationById.get(e.locationId)?.region === region)))
    .sort((a, b) => a.order - b.order);
}

/** Segments are shown only when both endpoints are visible: no implied shortcut across hidden stops. */
export function visibleSegments(segments: Segment[], events: EventSummary[]): Segment[] {
  const ids = new Set(events.map((e) => e.id));
  return segments.filter((s) => ids.has(s.fromEventId) && ids.has(s.toEventId));
}

export function segmentArrivingAt(segments: Segment[], eventId: string | null): Segment | null {
  if (!eventId) return null;
  return segments.find((s) => s.toEventId === eventId) ?? null;
}

export interface Place {
  location: Location;
  eventIds: string[];
}

/** One map feature per place; repeated visits stay one place with a dated visit list. */
export function placesFor(idx: JourneyIndex, events: EventSummary[]): Place[] {
  const by = new Map<string, Place>();
  for (const e of events) {
    if (!e.locationId) continue;
    const loc = idx.locationById.get(e.locationId);
    if (!loc || loc.lng === null || loc.lat === null) continue;
    const p = by.get(loc.id) ?? { location: loc, eventIds: [] };
    p.eventIds.push(e.id);
    by.set(loc.id, p);
  }
  return [...by.values()];
}

export function visitsAt(visits: Visit[], locationId: string, visibleIds: Set<string>) {
  return visits
    .filter((v) => v.locationId === locationId)
    .map((v) => ({ ...v, eventIds: v.eventIds.filter((id) => visibleIds.has(id)) }))
    .filter((v) => v.eventIds.length > 0);
}

/** When a marker is chosen: keep the current event if it is at that place, else its first visible event. */
export function eventForPlace(place: Place, currentId: string | null): string {
  if (currentId && place.eventIds.includes(currentId)) return currentId;
  return place.eventIds[0]!;
}

function describe(idx: JourneyIndex, id: string | null): string {
  const e = id ? idx.eventById.get(id) : undefined;
  if (!e) return '';
  const place = e.locationId ? idx.locationById.get(e.locationId)?.name : null;
  return `${e.title}, ${e.dateLabel}${place ? `, ${place}` : ''}.`;
}

function refilter(idx: JourneyIndex, state: JourneyState, period: string | null, region: Region | null): JourneyState {
  const events = filterEvents(idx, period, region);
  const wasPlaying = state.status === 'playing';
  let selected = state.selectedEventId;
  let announcement: string;
  if (!events.length) {
    selected = null;
    announcement = 'No events match these filters. Clear filters to see the full journey.';
  } else if (!selected || !events.some((e) => e.id === selected)) {
    selected = events[0]!.id;
    announcement = `${events.length} events shown. Selected ${describe(idx, selected)}`;
  } else {
    announcement = `${events.length} events shown.`;
  }
  return {
    ...state,
    period,
    region,
    selectedEventId: selected,
    status: wasPlaying ? 'paused' : state.status === 'completed' ? 'idle' : state.status,
    announcement: wasPlaying ? `${announcement} Playback paused.` : announcement,
    unknownEventLink: null,
    history: 'push',
  };
}

export function journeyReducer(idx: JourneyIndex) {
  return (state: JourneyState, action: JourneyAction): JourneyState => {
    const filtered = () => filterEvents(idx, state.period, state.region);
    switch (action.type) {
      case 'select': {
        if (!idx.eventById.has(action.id)) return state;
        const visible = filtered().some((e) => e.id === action.id);
        // Never silently select a hidden event: clear filters and say so.
        const base = visible ? state : { ...state, period: null, region: null };
        const fromUser = action.source === 'user';
        return {
          ...base,
          selectedEventId: action.id,
          status: fromUser && state.status === 'playing' ? 'paused' : state.status === 'completed' && fromUser ? 'idle' : state.status,
          announcement: `${visible ? '' : 'Filters cleared to show this event. '}${describe(idx, action.id)}${fromUser && state.status === 'playing' ? ' Playback paused.' : ''}`,
          unknownEventLink: null,
          history: fromUser ? 'push' : 'replace',
        };
      }
      case 'step': {
        const list = filtered();
        if (!list.length) return state;
        const i = list.findIndex((e) => e.id === state.selectedEventId);
        const next = list[Math.min(list.length - 1, Math.max(0, (i === -1 ? -1 : i) + action.direction))]!;
        return journeyReducer(idx)(state, { type: 'select', id: next.id, source: 'user' });
      }
      case 'setPeriod':
        return refilter(idx, state, action.period, state.region);
      case 'setRegion':
        return refilter(idx, state, state.period, action.region);
      case 'clearFilters':
        return refilter(idx, state, null, null);
      case 'setView':
        return { ...state, view: action.view, history: 'replace', announcement: action.view === 'list' ? 'Showing the chronological list.' : 'Showing the map.' };
      case 'hydrate': {
        const p = action.params;
        const period = p.period && idx.journey.periods.some((x) => x.id === p.period) ? p.period : null;
        const region = REGIONS.some((r) => r.id === p.region) ? (p.region as Region) : null;
        const view = p.view === 'list' ? 'list' : 'map';
        let next: JourneyState = { ...state, period, region, view, status: state.status === 'playing' ? 'paused' : state.status, history: 'none', unknownEventLink: null };
        if (p.event && !idx.eventById.has(p.event)) {
          const list = filterEvents(idx, period, region);
          return { ...next, selectedEventId: list[0]?.id ?? null, unknownEventLink: p.event, announcement: 'The linked event was not found in this edition.' };
        }
        const list = filterEvents(idx, period, region);
        if (p.event && !list.some((e) => e.id === p.event)) {
          next = { ...next, period: null, region: null, announcement: `Filters cleared to show the linked event. ${describe(idx, p.event)}` };
          return { ...next, selectedEventId: p.event };
        }
        const selected = p.event ?? list[0]?.id ?? null;
        return { ...next, selectedEventId: selected, announcement: p.event ? describe(idx, selected) : state.announcement };
      }
      case 'play': {
        const list = filtered();
        if (!list.length) return state;
        const selected = state.status === 'completed' || !state.selectedEventId || !list.some((e) => e.id === state.selectedEventId) ? list[0]!.id : state.selectedEventId;
        return { ...state, selectedEventId: selected, status: 'playing', announcement: `Guided journey playing${state.period || state.region ? ' through the filtered events' : ''}.`, history: 'replace' };
      }
      case 'pause':
        if (state.status !== 'playing') return state;
        return { ...state, status: 'paused', announcement: action.reason ? `Playback paused: ${action.reason}.` : 'Playback paused.', history: 'none' };
      case 'complete':
        return { ...state, status: 'completed', announcement: 'Guided journey complete.', history: 'none' };
      case 'restart': {
        const first = filtered()[0];
        if (!first) return state;
        return { ...state, selectedEventId: first.id, status: 'playing', announcement: `Restarted from ${describe(idx, first.id)}`, history: 'replace' };
      }
      case 'setSpeed':
        return { ...state, speed: action.speed, announcement: `Speed ${action.speed}×.`, history: 'none' };
    }
  };
}

/** Serialize for the URL (only meaningful values). */
export function toSearch(state: JourneyState): string {
  const s = new URLSearchParams();
  if (state.selectedEventId) s.set('event', state.selectedEventId);
  if (state.period) s.set('period', state.period);
  if (state.region) s.set('region', state.region);
  if (state.view === 'list') s.set('view', 'list');
  return s.toString();
}

export function fromSearch(search: URLSearchParams): UrlParams {
  const clean = (v: string | null) => (v && /^[a-z0-9-]{1,120}$/.test(v) ? v : null);
  return { event: clean(search.get('event')), period: clean(search.get('period')), region: clean(search.get('region')), view: clean(search.get('view')) };
}

/** Reading dwell (PLAN.md Section 5): clamp(8 s, summary words / 180 wpm, 20 s) ÷ speed. */
export function dwellMs(summary: string, speed: Speed): number {
  const words = summary.trim().split(/\s+/).filter(Boolean).length;
  const seconds = Math.min(20, Math.max(8, (words / 180) * 60));
  return (seconds * 1000) / speed;
}
