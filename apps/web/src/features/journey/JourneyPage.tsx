import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router';
import { useReducedMotion } from 'motion/react';
import { List, Map as MapIcon } from 'lucide-react';
import type { Journey, Region } from '@rizal/contracts';
import { PageHeader } from '../../components/editorial/editorial';
import { ErrorState, Skeleton } from '../../components/feedback/feedback';
import { EditorialReveal, RevealItem } from '../../components/motion/motion';
import { useJourney, useLiveVersion } from '../../lib/queries';
import { ChronologicalList } from './ChronologicalList';
import { DispatchDialog, DispatchPanel } from './dispatch/Dispatch';
import { AtlasMap, type AtlasHandle, type MapFailure } from './map/AtlasMap';
import { usePlayback } from './playback/usePlayback';
import {
  REGIONS,
  filterEvents,
  fromSearch,
  indexJourney,
  initialJourneyState,
  journeyReducer,
  placesFor,
  segmentArrivingAt,
  toSearch,
  visibleSegments,
  visitsAt,
} from './state/journey';
import { Timeline } from './timeline/Timeline';

export function JourneyPage() {
  const q = useJourney();
  return (
    <div className="wrap">
      <PageHeader
        eyebrow="The historical atlas · 1861–1896"
        title="A Life Beyond Borders"
        aside={
          <>
            Interactive historical edition
            <br />
            Public access · no login
          </>
        }
      >
        Follow José Rizal from Calamba to Madrid, Berlin, Tokyo, London and Dapitan. Choose a place,
        a date or press Play; every dispatch cites its sources.
      </PageHeader>
      {q.isPending && <JourneySkeleton />}
      {q.isError && (
        <ErrorState
          title="The atlas data could not be loaded"
          error={q.error}
          onRetry={() => q.refetch()}
        />
      )}
      {q.data && (
        <JourneyAtlas
          journey={q.data.data}
          contentVersion={q.data.meta.contentVersion}
          releaseStatus={q.data.meta.releaseStatus}
        />
      )}
      <ModuleLinks />
    </div>
  );
}

function JourneySkeleton() {
  return (
    <div className="frame p-3" aria-busy="true" aria-label="Loading the atlas">
      <Skeleton className="h-10 w-full mb-3" />
      <div className="grid lg:grid-cols-[minmax(0,1fr)_clamp(18rem,28%,25rem)] gap-3">
        <div className="h-[clamp(300px,50vh,480px)] lg:h-[clamp(28rem,68svh,40rem)] bg-map-water border border-border grid place-items-center">
          <span className="meta">Unfolding the historical atlas…</span>
        </div>
        <Skeleton className="h-64 lg:h-full" />
      </div>
      <Skeleton className="h-24 w-full mt-3" />
    </div>
  );
}

function JourneyAtlas({
  journey,
  contentVersion,
  releaseStatus,
}: {
  journey: Journey;
  contentVersion: string;
  releaseStatus: 'draft' | 'reviewed';
}) {
  const idx = useMemo(() => indexJourney(journey), [journey]);
  const reducer = useMemo(() => journeyReducer(idx), [idx]);
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();
  const [state, dispatch] = useReducer(reducer, initialJourneyState, (s) =>
    reducer(s, {
      type: 'hydrate',
      params: fromSearch(new URLSearchParams(window.location.search)),
    }),
  );
  const reducedMotion = !!useReducedMotion();
  const mapRef = useRef<AtlasHandle>(null);
  const [mapFailure, setMapFailure] = useState<MapFailure | null>(null);
  const [mapKey, setMapKey] = useState(0);
  const [mapReady, setMapReady] = useState(false);
  const [readerId, setReaderId] = useState<string | null>(null);
  const lastWritten = useRef(location.search.replace(/^\?/, ''));
  const panelRef = useRef<HTMLElement>(null);

  const events = useMemo(
    () => filterEvents(idx, state.period, state.region),
    [idx, state.period, state.region],
  );
  const segments = useMemo(
    () => visibleSegments(journey.segments, events),
    [journey.segments, events],
  );
  const places = useMemo(() => placesFor(idx, events), [idx, events]);
  const visibleIds = useMemo(() => new Set(events.map((e) => e.id)), [events]);
  const eventCounts = useMemo(
    () => new Map(places.map((p) => [p.location.id, p.eventIds.length])),
    [places],
  );
  const selected = state.selectedEventId ? idx.eventById.get(state.selectedEventId) : undefined;
  const selectedLocation = selected?.locationId
    ? (idx.locationById.get(selected.locationId) ?? null)
    : null;
  const activeSegment =
    state.status === 'playing' ? null : segmentArrivingAt(segments, state.selectedEventId);
  const periodTitles = useMemo(
    () => new Map(journey.periods.map((p) => [p.id, p.title])),
    [journey.periods],
  );
  const workTitles = useMemo(
    () =>
      new Map([
        ['noli-me-tangere', 'Noli Me Tángere'],
        ['el-filibusterismo', 'El Filibusterismo'],
        ['mi-ultimo-adios', 'Mi último adiós'],
        ['sobre-la-indolencia', 'Sobre la indolencia de los filipinos'],
        ['filipinas-dentro-de-cien-anos', 'Filipinas dentro de cien años'],
      ]),
    [],
  );

  usePlayback({ state, dispatch, events, segments, mapRef, reducedMotion });

  // URL → state on browser back/forward (never restarts playback, never echoes a new entry).
  useEffect(() => {
    const search = location.search.replace(/^\?/, '');
    if (search === lastWritten.current) return;
    lastWritten.current = search;
    if (navigationType === 'POP')
      dispatch({ type: 'hydrate', params: fromSearch(new URLSearchParams(search)) });
  }, [location.search, navigationType]);

  // State → URL: discrete user choices push history; playback and scrubbing replace it.
  useEffect(() => {
    if (state.history === 'none') return;
    const search = toSearch(state);
    if (search === lastWritten.current) return;
    lastWritten.current = search;
    navigate(
      { pathname: '/', search: search ? `?${search}` : '' },
      { replace: state.history === 'replace', preventScrollReset: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.selectedEventId, state.period, state.region, state.view]);

  // Camera follows manual selection (playback moves the camera itself).
  useEffect(() => {
    if (!mapReady || state.status === 'playing' || !selected?.locationId) return;
    void mapRef.current?.focusPlace(selected.locationId, !reducedMotion, 1000);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.selectedEventId, mapReady]);

  // A new dispatch starts at the top of the scrollable desktop panel.
  useEffect(() => {
    panelRef.current?.scrollTo?.({ top: 0 });
  }, [state.selectedEventId]);

  // Opening the full reading view pauses playback.
  const openReader = useCallback((id: string) => {
    dispatch({ type: 'pause', reason: 'reading the full dispatch' });
    setReaderId(id);
  }, []);

  const live = useLiveVersion(true);
  const newer = live.data && live.data !== contentVersion;
  useEffect(() => {
    if (newer) dispatch({ type: 'pause', reason: 'a newer edition is available' });
  }, [newer]);

  const visits = selectedLocation ? visitsAt(journey.visits, selectedLocation.id, visibleIds) : [];
  const panel = (compact: boolean) => (
    <DispatchPanel
      event={selected}
      location={selectedLocation}
      visits={visits}
      eventsById={idx.eventById}
      periodTitles={periodTitles}
      workTitles={workTitles}
      onSelect={(id) => dispatch({ type: 'select', id, source: 'user' })}
      onOpen={() => selected && openReader(selected.id)}
      compact={compact}
    />
  );

  return (
    <>
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {state.announcement}
      </p>
      {releaseStatus === 'draft' && (
        <p className="meta border-l-4 border-burgundy pl-3 mb-3">
          Draft edition<span className="hidden md:inline"> {contentVersion}</span>: sources cited;
          editorial review pending.
          <span className="hidden md:inline">
            {' '}
            Every dispatch cites fetched public-domain or institutional sources.
          </span>
        </p>
      )}
      {newer && (
        <div role="status" className="panel p-3 mb-3 flex flex-wrap items-center gap-3">
          <span>A newer edition of the archive has been published.</span>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={() => window.location.reload()}
          >
            Reload to update
          </button>
        </div>
      )}
      {state.unknownEventLink && (
        <div role="status" className="panel p-3 mb-3">
          The linked event “{state.unknownEventLink}” is not in this edition. Showing the start of
          the journey instead.
        </div>
      )}

      <section aria-labelledby="dispatches-heading" className="frame p-3">
        <div className="flex flex-col gap-2 pb-3 mb-3 border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0 min-w-0">
              <h2 id="dispatches-heading" className="text-[1.375rem] m-0">
                Dispatches from Abroad
              </h2>
              <p className="eyebrow m-0 hidden md:block">
                Special supplement · cartographic dispatch
              </p>
            </div>
            <div className="flex gap-1 shrink-0">
              <label className="sr-only" htmlFor="region-filter">
                Filter by region
              </label>
              <select
                id="region-filter"
                className="field !min-h-[36px] !py-1"
                value={state.region ?? ''}
                onChange={(e) =>
                  dispatch({ type: 'setRegion', region: (e.target.value || null) as Region | null })
                }
              >
                <option value="">All regions</option>
                {REGIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <div role="group" aria-label="View" className="flex">
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-pressed={state.view === 'map'}
                  onClick={() => dispatch({ type: 'setView', view: 'map' })}
                >
                  <MapIcon aria-hidden="true" size={15} /> Map
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  aria-pressed={state.view === 'list'}
                  onClick={() => dispatch({ type: 'setView', view: 'list' })}
                >
                  <List aria-hidden="true" size={15} /> List
                </button>
              </div>
            </div>
          </div>
          <div
            className="scroll-x md:overflow-visible flex md:flex-wrap gap-1 pb-1 -mb-1 md:pb-0 md:mb-0 min-w-0"
            role="group"
            aria-label="Filter by period"
          >
            <button
              type="button"
              className="btn btn-sm shrink-0"
              aria-pressed={!state.period}
              onClick={() => dispatch({ type: 'setPeriod', period: null })}
            >
              All periods
            </button>
            {journey.periods.map((p) => (
              <button
                key={p.id}
                type="button"
                className="btn btn-sm shrink-0"
                aria-pressed={state.period === p.id}
                onClick={() => dispatch({ type: 'setPeriod', period: p.id })}
              >
                {p.title}
              </button>
            ))}
          </div>
        </div>

        {events.length === 0 ? (
          <div className="py-10 flex flex-col items-start gap-3" role="status">
            <h3 className="m-0 text-xl">No events match these filters</h3>
            <p className="meta m-0">
              Try another period or region, or clear the filters to see the full journey.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => dispatch({ type: 'clearFilters' })}
            >
              Clear filters
            </button>
          </div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_clamp(18rem,28%,25rem)]">
            {/* The map sets the row height on desktop; the panel fills it and scrolls (contain:size stops it stretching the row). */}
            <div className="relative h-[clamp(300px,50vh,480px)] lg:h-[clamp(28rem,68svh,40rem)] border border-border overflow-hidden">
              {state.view === 'list' ? (
                <ChronologicalList
                  events={events}
                  periods={journey.periods}
                  locationById={idx.locationById}
                  selectedId={state.selectedEventId}
                  dispatch={dispatch}
                  onOpen={openReader}
                />
              ) : mapFailure ? (
                <div className="h-full grid place-items-center p-4 bg-map-water">
                  <ErrorState
                    title="The interactive atlas is unavailable"
                    onRetry={() => {
                      setMapFailure(null);
                      setMapReady(false);
                      setMapKey((k) => k + 1);
                    }}
                  >
                    <p className="meta m-0">
                      {mapFailure === 'webgl'
                        ? 'This browser or device could not start the map (WebGL2 is required).'
                        : mapFailure === 'context-lost'
                          ? 'The graphics context was lost.'
                          : 'The map geometry could not be downloaded.'}{' '}
                      The full chronology is available as a list.
                    </p>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => dispatch({ type: 'setView', view: 'list' })}
                    >
                      Show the chronological list
                    </button>
                  </ErrorState>
                </div>
              ) : (
                <AtlasMap
                  key={mapKey}
                  ref={mapRef}
                  places={places}
                  segments={segments}
                  selectedLocationId={selectedLocation?.id ?? null}
                  activeSegment={activeSegment}
                  eventCounts={eventCounts}
                  onSelectPlace={(place) => {
                    const id = place.eventIds.includes(state.selectedEventId ?? '')
                      ? state.selectedEventId!
                      : place.eventIds[0]!;
                    dispatch({ type: 'select', id, source: 'user' });
                  }}
                  onUserGesture={() => dispatch({ type: 'pause', reason: 'you moved the map' })}
                  onFailure={setMapFailure}
                  onReady={() => setMapReady(true)}
                />
              )}
            </div>
            <aside
              ref={panelRef}
              aria-label="Selected dispatch"
              className="panel hidden lg:block [contain:size] overflow-y-auto overscroll-contain"
            >
              {panel(false)}
            </aside>
            <aside aria-label="Selected dispatch" className="panel lg:hidden">
              {panel(true)}
            </aside>
          </div>
        )}

        <Timeline
          events={events}
          periods={journey.periods}
          state={state}
          dispatch={dispatch}
          reducedMotion={reducedMotion}
        />
      </section>
      <p className="meta mt-2 flex flex-wrap md:flex-nowrap justify-between gap-x-6 gap-y-1">
        <span className="min-w-0">
          Explore by selecting a pin, a milestone, or the list view. Playback starts only when you
          press Play. Map: modern generalized coastlines, not nineteenth-century boundaries; made
          with Natural Earth · MapLibre.
        </span>
        <span className="shrink-0">
          {state.period || state.region
            ? `${events.length} of ${journey.events.length} events shown`
            : `${journey.events.length} events`}
        </span>
      </p>
      <DispatchDialog eventId={readerId} onClose={() => setReaderId(null)} />
    </>
  );
}

function ModuleLinks() {
  const items = [
    {
      n: '01',
      eyebrow: 'The life',
      title: 'Biography & milestones',
      text: 'Seven chapters of a life shaped by education, reform and exile.',
      to: '/biography',
    },
    {
      n: '02',
      eyebrow: 'The literary canon',
      title: 'Literary columns',
      text: 'The two novels, the farewell poem in three languages, and two essays.',
      to: '/works',
    },
    {
      n: '03',
      eyebrow: 'Civic literacy',
      title: 'Reader’s examination',
      text: 'Study guides, discussion prompts and quizzes with explained answers.',
      to: '/study',
    },
  ];
  return (
    <EditorialReveal
      as="section"
      className="grid md:grid-cols-3 gap-5 mt-8 pt-4 border-t-[3px] border-double border-ink"
    >
      {items.map((i) => (
        <RevealItem
          as="article"
          key={i.to}
          className="md:border-r md:last:border-r-0 border-border md:pr-5"
        >
          <p className="eyebrow m-0">
            {i.n} / {i.eyebrow}
          </p>
          <h2 className="text-[1.5rem] mt-1 mb-1">
            <Link to={i.to} className="text-ink no-underline hover:text-burgundy hover:underline">
              {i.title}
            </Link>
          </h2>
          <p className="m-0 text-muted text-base">{i.text}</p>
        </RevealItem>
      ))}
      <p className="md:col-span-3 meta m-0">
        Also: <Link to="/dilemmas">Decision dilemmas</Link> ·{' '}
        <Link to="/references">References &amp; credits</Link>
      </p>
    </EditorialReveal>
  );
}
