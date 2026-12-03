import { useEffect, useRef, useState, type Dispatch } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import type { EventSummary, Period } from '@rizal/contracts';
import { SPEEDS, type JourneyAction, type JourneyState, type Speed } from '../state/journey';

export function Timeline({
  events,
  periods,
  state,
  dispatch,
  reducedMotion,
}: {
  events: EventSummary[];
  periods: Period[];
  state: JourneyState;
  dispatch: Dispatch<JourneyAction>;
  reducedMotion: boolean;
}) {
  const trackRef = useRef<HTMLOListElement>(null);
  const index = events.findIndex((e) => e.id === state.selectedEventId);
  const current = index >= 0 ? events[index] : undefined;
  const [scrub, setScrub] = useState<number | null>(null);
  const periodTitle = new Map(periods.map((p) => [p.id, p.title]));
  const playing = state.status === 'playing';

  // Reveal the active milestone inside the horizontal track only (never scrolls the page).
  useEffect(() => {
    const track = trackRef.current;
    const el = track?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!track || !el) return;
    const left = el.offsetLeft - track.clientWidth / 2 + el.clientWidth / 2;
    if (typeof track.scrollTo === 'function')
      track.scrollTo({ left, behavior: reducedMotion ? 'auto' : 'smooth' });
    else track.scrollLeft = left;
  }, [state.selectedEventId, reducedMotion]);

  const commitScrub = () => {
    if (scrub === null) return;
    const e = events[scrub - 1];
    setScrub(null);
    if (e && e.id !== state.selectedEventId) dispatch({ type: 'select', id: e.id, source: 'user' });
  };
  const shown = scrub ?? index + 1;
  const scrubEvent = events[shown - 1];

  return (
    <section
      aria-labelledby="timeline-heading"
      className="mt-3 pt-3 border-t-[3px] border-double border-sepia"
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(13rem,15rem)_1fr] items-start">
        <div>
          <p className="eyebrow m-0">Chronological index</p>
          <h2 id="timeline-heading" className="text-[1.375rem] m-0 mt-1 mb-2">
            Journey timeline
          </h2>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Playback controls">
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Previous event"
              disabled={index <= 0}
              onClick={() => dispatch({ type: 'step', direction: -1 })}
            >
              <ChevronLeft aria-hidden="true" size={16} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              disabled={!events.length}
              onClick={() => dispatch(playing ? { type: 'pause' } : { type: 'play' })}
              aria-label={
                playing
                  ? 'Pause guided journey'
                  : state.status === 'paused'
                    ? 'Resume guided journey'
                    : 'Play guided journey'
              }
            >
              {playing ? (
                <Pause aria-hidden="true" size={16} />
              ) : (
                <Play aria-hidden="true" size={16} />
              )}
              {playing ? 'Pause' : state.status === 'paused' ? 'Resume' : 'Play'}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Next event"
              disabled={index < 0 || index >= events.length - 1}
              onClick={() => dispatch({ type: 'step', direction: 1 })}
            >
              <ChevronRight aria-hidden="true" size={16} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              aria-label="Restart guided journey from the first event"
              disabled={!events.length}
              onClick={() => dispatch({ type: 'restart' })}
            >
              <RotateCcw aria-hidden="true" size={16} />
            </button>
            <label className="inline-flex items-center gap-1 meta">
              <span className="sr-only">Playback speed</span>
              <select
                className="field !min-h-[36px] !py-1"
                value={state.speed}
                onChange={(e) =>
                  dispatch({ type: 'setSpeed', speed: Number(e.target.value) as Speed })
                }
                aria-label="Playback speed"
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s}×
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="meta mt-2 mb-0" aria-live="off">
            {events.length ? (
              <>
                Event {Math.max(index + 1, 0)} of {events.length}
                {state.period || state.region ? ' (filtered)' : ''}
                {current && <> · {current.dateLabel}</>}
              </>
            ) : (
              'No events match the filters.'
            )}
          </p>
          <div className="mt-1 h-1 bg-border-light" aria-hidden="true">
            <div
              className="h-1 bg-burgundy transition-[width] duration-300"
              style={{ width: events.length ? `${((index + 1) / events.length) * 100}%` : '0%' }}
            />
          </div>
        </div>

        <div className="min-w-0">
          {events.length > 1 && (
            <div className="mb-2">
              <label htmlFor="timeline-scrub" className="meta block">
                Scrub through events
                {scrubEvent ? `: ${scrubEvent.dateLabel}, ${scrubEvent.title}` : ''}
              </label>
              <input
                id="timeline-scrub"
                type="range"
                min={1}
                max={events.length}
                step={1}
                value={Math.max(1, shown)}
                aria-valuetext={
                  scrubEvent
                    ? `Event ${shown} of ${events.length}: ${scrubEvent.title}, ${scrubEvent.dateLabel}`
                    : undefined
                }
                onChange={(e) => setScrub(Number(e.target.value))}
                onPointerUp={commitScrub}
                onKeyUp={commitScrub}
                onBlur={commitScrub}
                className="w-full accent-[var(--color-burgundy)] min-h-[32px]"
              />
            </div>
          )}
          <ol
            ref={trackRef}
            className="scroll-x flex gap-0 m-0 p-0 pb-2 list-none relative"
            aria-label="Milestones"
          >
            {events.map((e, i) => {
              const year = e.date.start?.year ?? '—';
              const prev = events[i - 1];
              const newPeriod = !prev || prev.periodIds[0] !== e.periodIds[0];
              const selected = e.id === state.selectedEventId;
              return (
                <li key={e.id} className="relative shrink-0 w-[8.5rem]">
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 top-[1.85rem] h-px bg-border"
                  />
                  <p
                    className={`eyebrow m-0 h-4 text-[0.625rem] truncate pr-2 ${newPeriod ? '' : 'invisible'}`}
                  >
                    {periodTitle.get(e.periodIds[0] ?? '') ?? ''}
                  </p>
                  <button
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => dispatch({ type: 'select', id: e.id, source: 'user' })}
                    className={`relative flex flex-col items-start text-left w-full pt-1 pr-2 bg-transparent border-0 cursor-pointer min-h-[44px] ${selected ? 'text-burgundy' : 'text-muted hover:text-ink'}`}
                  >
                    <span
                      aria-hidden="true"
                      className={`block w-3 h-3 rounded-full border-2 border-parchment mb-1 ${selected ? 'bg-burgundy outline outline-1 outline-burgundy' : 'bg-sepia'}`}
                    />
                    <span
                      className={`font-display text-base leading-none ${selected ? 'font-bold' : ''}`}
                    >
                      {year}
                    </span>
                    <span className="font-sans text-[0.75rem] leading-tight mt-1 line-clamp-2">
                      {e.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
