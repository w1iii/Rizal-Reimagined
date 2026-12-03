import type { Dispatch } from 'react';
import type { EventSummary, Location, Period } from '@rizal/contracts';
import type { JourneyAction } from './state/journey';
import { StatusChip } from './dispatch/Dispatch';

/** Complete text alternative to the map: every filtered event, grouped by period, keyboard-operable. */
export function ChronologicalList({
  events,
  periods,
  locationById,
  selectedId,
  dispatch,
  onOpen,
}: {
  events: EventSummary[];
  periods: Period[];
  locationById: Map<string, Location>;
  selectedId: string | null;
  dispatch: Dispatch<JourneyAction>;
  onOpen: (id: string) => void;
}) {
  const groups = periods
    .map((p) => ({ period: p, items: events.filter((e) => e.periodIds[0] === p.id) }))
    .filter((g) => g.items.length > 0);
  return (
    <div
      className="bg-surface border border-border h-full overflow-y-auto p-4"
      aria-label="Chronological list of events"
    >
      {groups.map((g) => (
        <section key={g.period.id} aria-labelledby={`list-${g.period.id}`} className="mb-4">
          <h3 id={`list-${g.period.id}`} className="eyebrow m-0 mb-1">
            {g.period.title} · {g.period.startYear}–{g.period.endYear}
          </h3>
          <ol className="m-0 p-0 list-none">
            {g.items.map((e) => {
              const loc = e.locationId ? locationById.get(e.locationId) : null;
              const selected = e.id === selectedId;
              return (
                <li
                  key={e.id}
                  className={`border-b border-border-light py-2 ${selected ? 'bg-parchment -mx-2 px-2' : ''}`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-baseline gap-x-3">
                    <span className="meta w-32 shrink-0">{e.dateLabel}</span>
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        aria-current={selected ? 'true' : undefined}
                        className="text-left bg-transparent border-0 p-0 cursor-pointer font-display text-lg text-ink hover:text-burgundy min-h-[32px]"
                        onClick={() => dispatch({ type: 'select', id: e.id, source: 'user' })}
                      >
                        {e.title}
                      </button>
                      <p className="meta m-0">
                        {loc ? loc.name : 'Place not recorded'} ·{' '}
                        <StatusChip status={e.verificationStatus} />
                      </p>
                      <p className="m-0 text-[0.9375rem]">{e.summary}</p>
                      <button
                        type="button"
                        className="btn btn-sm btn-quiet !px-0 text-burgundy"
                        onClick={() => onOpen(e.id)}
                      >
                        Read full dispatch
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
