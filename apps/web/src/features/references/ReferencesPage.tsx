import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { ExternalSource, PageHeader } from '../../components/editorial/editorial';
import { EmptyState, ErrorState, SkeletonLines, SourceBadge } from '../../components/feedback/feedback';
import { useReferences } from '../../lib/queries';

const TYPES = [
  { id: '', label: 'All types' },
  { id: 'primary', label: 'Primary sources' },
  { id: 'secondary', label: 'Secondary sources' },
  { id: 'institutional', label: 'Institutions' },
  { id: 'dataset', label: 'Map data' },
  { id: 'software', label: 'Software' },
  { id: 'font', label: 'Fonts' },
];

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function ReferencesPage() {
  const [input, setInput] = useState('');
  const [type, setType] = useState('');
  const q = useDebounced(input.trim(), 250);
  const res = useReferences({ q, type });
  const location = useLocation();

  // Honour #ref-<id> anchors from citations once rows exist.
  useEffect(() => {
    if (!location.hash || !res.data) return;
    const el = document.getElementById(location.hash.slice(1));
    if (el) {
      el.scrollIntoView({ block: 'start' });
      el.focus({ preventScroll: true });
    }
  }, [location.hash, res.data]);

  const rows = res.data?.data ?? [];
  return (
    <div className="wrap">
      <PageHeader eyebrow="Archive index" title="References & credits">
        Every source cited on this site, with rights and where it is used. Includes the map data, software and fonts.
      </PageHeader>
      <form role="search" className="flex flex-col md:flex-row gap-2 mb-4" onSubmit={(e) => e.preventDefault()}>
        <label className="flex-1 flex flex-col gap-1">
          <span className="meta">Search titles, authors and notes</span>
          <input type="search" className="field" value={input} maxLength={80} onChange={(e) => setInput(e.target.value)} placeholder="e.g. Craig, Derbyshire, NHCP" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="meta">Type</span>
          <select className="field" value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </form>
      <p className="meta" aria-live="polite">
        {res.isFetching ? 'Searching…' : res.data ? `${rows.length} ${rows.length === 1 ? 'source' : 'sources'}` : ''}
      </p>
      {res.isPending && <SkeletonLines lines={8} />}
      {res.isError && <ErrorState error={res.error} onRetry={() => res.refetch()} />}
      {res.data && rows.length === 0 && (
        <EmptyState
          title="No sources match"
          action={
            <button
              type="button"
              className="btn"
              onClick={() => {
                setInput('');
                setType('');
              }}
            >
              Clear search
            </button>
          }
        >
          Try a shorter search or another type.
        </EmptyState>
      )}
      {rows.length > 0 && (
        <ol className="m-0 p-0 list-none border-t-[3px] border-double border-ink" aria-busy={res.isFetching}>
          {rows.map((r) => (
            <li key={r.id} id={`ref-${r.id}`} tabIndex={-1} className="grid md:grid-cols-[10rem_1fr] gap-x-6 gap-y-1 py-4 border-b border-border outline-none target:bg-surface">
              <div className="meta">
                <span className="chip">{r.type}</span>
                {r.year && <span className="block mt-1">{r.year}</span>}
              </div>
              <div>
                <h2 className="text-xl m-0">{r.title}</h2>
                <p className="m-0 text-[0.9375rem]">
                  {[r.author, r.publisher].filter(Boolean).join(' · ')}
                </p>
                <p className="m-0 meta">
                  Rights: {r.rights}
                  {r.accessed && ` · Accessed ${r.accessed}`}
                  {r.usedFor.length > 0 && ` · Used for: ${r.usedFor.join(', ')}`}
                </p>
                {r.notes && <p className="m-0 meta">{r.notes}</p>}
                {r.url && <ExternalSource href={r.url}>{new URL(r.url).hostname}</ExternalSource>}
                <span className="block font-mono text-xs text-muted mt-1">{r.id}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4">
        <SourceBadge meta={res.data?.meta} />
      </div>
    </div>
  );
}
