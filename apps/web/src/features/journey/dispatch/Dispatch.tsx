import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { BookOpen, X } from 'lucide-react';
import type { DatePrecision, EventSummary, Location, Visit } from '@rizal/contracts';
import { CitationList, VariantList } from '../../../components/editorial/editorial';
import { ErrorState, SkeletonLines, SourceBadge } from '../../../components/feedback/feedback';
import { EASE } from '../../../components/motion/motion';
import { useEventDetail } from '../../../lib/queries';

const PRECISION_NOTE: Record<DatePrecision, string> = {
  day: 'Exact day recorded.',
  month: 'Month recorded; day not given in the sources.',
  year: 'Year recorded; month and day not given.',
  range: 'A span of time rather than a single day.',
  approximate: 'Approximate date inferred from the sources.',
  unknown: 'Date not known.',
};

const REGION_LABEL: Record<string, string> = {
  philippines: 'Philippines',
  asia: 'Asia',
  europe: 'Europe',
  americas: 'Americas',
  africa: 'Africa',
};

export function StatusChip({ status }: { status: EventSummary['verificationStatus'] }) {
  if (status === 'reviewed') return <span className="chip">Reviewed</span>;
  if (status === 'disputed') return <span className="chip chip-warn">Sources disagree</span>;
  return <span className="chip">Sourced · review pending</span>;
}

export function DispatchPanel({
  event,
  location,
  visits,
  eventsById,
  periodTitles,
  workTitles,
  onSelect,
  onOpen,
  compact,
}: {
  event: EventSummary | undefined;
  location: Location | null;
  visits: Visit[];
  eventsById: Map<string, EventSummary>;
  periodTitles: Map<string, string>;
  workTitles: Map<string, string>;
  onSelect: (id: string) => void;
  onOpen: () => void;
  compact?: boolean;
}) {
  if (!event) {
    return (
      <div className="p-4">
        <p className="eyebrow m-0">Selected dispatch</p>
        <p className="meta">
          Choose a place on the map, a milestone, or an item in the chronological list.
        </p>
      </div>
    );
  }
  const otherEvents = visits.flatMap((v) =>
    v.eventIds.filter((id) => id !== event.id).map((id) => ({ id, visit: v })),
  );
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.article
        key={event.id}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE } }}
        exit={{ opacity: 0, transition: { duration: 0.1 } }}
        className={`flex flex-col ${compact ? 'p-3 gap-1' : 'p-4 md:p-5 pb-0 md:pb-0 gap-2 min-h-full'}`}
        aria-labelledby="dispatch-title"
      >
        <p className="eyebrow m-0">
          Selected dispatch
          {location ? ` · ${REGION_LABEL[location.region]}` : ' · Place not recorded'}
        </p>
        <h2
          id="dispatch-title"
          className={`m-0 ${compact ? 'text-[1.375rem]' : 'text-[1.625rem]'}`}
        >
          {event.title}
        </h2>
        <p className="meta m-0">
          <span className="font-semibold text-ink">{event.dateLabel}</span> ·{' '}
          {location ? location.name : 'Location not given in the sources'}
          <span className="block">{PRECISION_NOTE[event.date.precision]}</span>
        </p>
        <div className="flex flex-wrap gap-1">
          {event.periodIds.map((p) => (
            <span key={p} className="chip">
              {periodTitles.get(p)}
            </span>
          ))}
          <StatusChip status={event.verificationStatus} />
        </div>
        <hr className="w-full border-0 border-t border-border my-1" />
        <p className={`m-0 ${compact ? 'text-base line-clamp-3' : 'text-[1rem] leading-relaxed'}`}>
          {event.summary}
        </p>
        {!compact && event.workIds.length > 0 && (
          <p className="m-0 meta">
            Related works:{' '}
            {event.workIds.map((w, i) => (
              <span key={w}>
                {i > 0 && ', '}
                <Link to={`/works/${w}`}>{workTitles.get(w) ?? w}</Link>
              </span>
            ))}
          </p>
        )}
        {!compact && otherEvents.length > 0 && location && (
          <div>
            <p className="eyebrow m-0 mt-1">Other dated events at {location.name}</p>
            <ul className="m-0 p-0 list-none flex flex-col">
              {otherEvents.slice(0, 6).map(({ id, visit }) => {
                const ev = eventsById.get(id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      className="text-left w-full bg-transparent border-0 p-0 py-1 min-h-[36px] cursor-pointer text-burgundy hover:underline"
                      onClick={() => onSelect(id)}
                    >
                      <span className="meta block">{ev?.dateLabel}</span>
                      <span className="block leading-snug">{ev?.title}</span>
                      <span className="sr-only"> ({visit.label})</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div
          className={
            compact
              ? 'mt-1'
              : 'mt-auto sticky bottom-0 bg-surface pt-3 pb-4 md:pb-5 border-t border-border-light'
          }
        >
          <button
            type="button"
            className="btn btn-primary max-w-full whitespace-normal text-left"
            onClick={onOpen}
          >
            <BookOpen aria-hidden="true" size={16} className="shrink-0" /> Read full dispatch
          </button>
        </div>
      </m.article>
    </AnimatePresence>
  );
}

/** Modal reading view: Escape closes, focus is contained, and focus returns to the opener. */
export function DispatchDialog({
  eventId,
  onClose,
}: {
  eventId: string | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<Element | null>(null);
  const q = useEventDetail(eventId);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (eventId && !d.open) {
      opener.current = document.activeElement;
      d.showModal();
    } else if (!eventId && d.open) {
      d.close();
    }
  }, [eventId]);

  const ev = q.data?.data;
  return (
    <dialog
      ref={ref}
      className="reader m-auto"
      aria-labelledby="reader-title"
      onClose={() => {
        onClose();
        (opener.current as HTMLElement | null)?.focus?.();
      }}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="sticky top-0 bg-surface border-b border-border flex items-center justify-between px-4 py-2 z-10">
        <p className="eyebrow m-0">Full dispatch</p>
        <button type="button" className="btn btn-sm" onClick={() => ref.current?.close()}>
          <X aria-hidden="true" size={16} /> Close
        </button>
      </div>
      <div className="px-5 md:px-8 py-5 overflow-y-auto" aria-busy={q.isPending}>
        {q.isPending && eventId && (
          <div className="flex flex-col gap-3">
            <h2 id="reader-title" className="sr-only">
              Loading dispatch
            </h2>
            <SkeletonLines lines={6} />
          </div>
        )}
        {q.isError && (
          <ErrorState
            title="This dispatch could not be loaded"
            error={q.error}
            onRetry={() => q.refetch()}
          >
            <h2 id="reader-title" className="sr-only">
              Dispatch unavailable
            </h2>
          </ErrorState>
        )}
        {ev && (
          <article>
            <h2 id="reader-title" className="text-[2rem] mt-0 mb-1">
              {ev.title}
            </h2>
            <p className="meta mt-0">
              <span className="font-semibold text-ink">{ev.dateLabel}</span>
              {ev.date.sourceWording && <> · Source wording: “{ev.date.sourceWording}”</>} ·{' '}
              {PRECISION_NOTE[ev.date.precision]}
              <br />
              {ev.location ? (
                <>
                  {ev.location.name}, {ev.location.modernName}
                  {ev.location.coordinatePrecision !== 'site' &&
                    ' (map point is an approximate city centre)'}
                  {ev.location.coordinateNote && ` — ${ev.location.coordinateNote}`}
                </>
              ) : (
                'Location not given in the cited sources; not placed on the map.'
              )}
            </p>
            <div className="flex flex-wrap gap-1 mb-3">
              <StatusChip status={ev.verificationStatus} />
            </div>
            <div className="prose-rizal measure">
              {ev.narrative.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            <h3 className="eyebrow mt-5 mb-1">Historical significance</h3>
            <p className="measure mt-0">{ev.significance}</p>
            {ev.works.length > 0 && (
              <>
                <h3 className="eyebrow mt-4 mb-1">Writings</h3>
                <ul className="mt-0">
                  {ev.works.map((w) => (
                    <li key={`${w.id}-${w.relation}`}>
                      <Link to={`/works/${w.id}`}>{w.title}</Link>{' '}
                      <span className="meta">({w.relation})</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <VariantList variants={ev.variants} />
            <CitationList citations={ev.citations} />
            <div className="mt-4">
              <SourceBadge meta={q.data?.meta} />
            </div>
          </article>
        )}
      </div>
    </dialog>
  );
}
