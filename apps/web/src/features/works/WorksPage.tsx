import { useState } from 'react';
import { Link } from 'react-router';
import { LayoutGroup } from 'motion/react';
import * as m from 'motion/react-m';
import { PageHeader } from '../../components/editorial/editorial';
import {
  EmptyState,
  ErrorState,
  SkeletonLines,
  SourceBadge,
} from '../../components/feedback/feedback';
import { EASE, EditorialReveal, RevealItem } from '../../components/motion/motion';
import { useWorks } from '../../lib/queries';

const GENRES = [
  { id: '', label: 'All works' },
  { id: 'novel', label: 'Novels' },
  { id: 'poem', label: 'Poetry' },
  { id: 'essay', label: 'Essays' },
];

export function WorksPage() {
  const q = useWorks();
  const [genre, setGenre] = useState('');
  const works = q.data?.data.filter((w) => !genre || w.genre === genre) ?? [];
  return (
    <div className="wrap">
      <PageHeader eyebrow="The literary canon" title="Literary columns">
        Two novels, a farewell poem in Spanish, English and Tagalog, and two essays from La
        Solidaridad. Summaries cite the public-domain texts they describe.
      </PageHeader>
      <LayoutGroup id="genre">
        <div
          role="group"
          aria-label="Filter by genre"
          className="flex flex-wrap gap-4 border-b border-border mb-6"
        >
          {GENRES.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={genre === g.id}
              onClick={() => setGenre(g.id)}
              className={`relative bg-transparent border-0 px-0 pb-2 pt-1 min-h-[44px] cursor-pointer font-sans text-[0.9375rem] font-bold uppercase tracking-[0.1em] ${
                genre === g.id ? 'text-burgundy' : 'text-ink hover:text-burgundy'
              }`}
            >
              {g.label}
              {genre === g.id && (
                <m.span
                  layoutId="genre-underline"
                  className="absolute left-0 right-0 -bottom-px h-[2px] bg-burgundy"
                  transition={{ duration: 0.2, ease: EASE }}
                />
              )}
            </button>
          ))}
        </div>
      </LayoutGroup>
      {q.isPending && <SkeletonLines lines={8} />}
      {q.isError && (
        <ErrorState
          title="The works could not be loaded"
          error={q.error}
          onRetry={() => q.refetch()}
        />
      )}
      {q.data && works.length === 0 && (
        <EmptyState
          title="No works in this category"
          action={
            <button className="btn" type="button" onClick={() => setGenre('')}>
              Show all works
            </button>
          }
        />
      )}
      {works.length > 0 && (
        <EditorialReveal className="grid md:grid-cols-2 xl:grid-cols-3 gap-x-8 gap-y-8">
          {works.map((w) => (
            <RevealItem
              as="article"
              key={w.id}
              className="border-t-[3px] border-double border-ink pt-3 flex flex-col"
            >
              <p className="eyebrow m-0">
                {w.genre} · {w.dateLabel}
              </p>
              <h2 className="text-[1.75rem] mt-1 mb-0" lang="es">
                <Link
                  to={`/works/${w.id}`}
                  className="text-ink no-underline hover:text-burgundy hover:underline"
                >
                  {w.title}
                </Link>
              </h2>
              <p className="meta mt-0">{w.englishTitle}</p>
              <p className="text-base mt-0 mb-5">{w.summary}</p>
              <Link to={`/works/${w.id}`} className="btn btn-sm self-start mt-auto">
                Open the study column
              </Link>
            </RevealItem>
          ))}
        </EditorialReveal>
      )}
      <div className="mt-6">
        <SourceBadge meta={q.data?.meta} />
      </div>
    </div>
  );
}
