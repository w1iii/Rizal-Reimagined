import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import type { Edition } from '@rizal/contracts';
import { CitationList, ExternalSource, PageHeader } from '../../components/editorial/editorial';
import { ErrorState, SkeletonLines, SourceBadge } from '../../components/feedback/feedback';
import { EASE, InkDivider } from '../../components/motion/motion';
import { ApiError } from '../../lib/api';
import { useWork } from '../../lib/queries';
import { NotFound } from '../NotFound';
import { ChapterCarousel } from './ChapterCarousel';

const LANG: Record<Edition['language'], string> = {
  es: 'Spanish (original)',
  en: 'English',
  tl: 'Tagalog',
};

function PoemReader({ editions }: { editions: Edition[] }) {
  const withText = editions.filter((e) => e.text);
  const [active, setActive] = useState(withText[0]?.id ?? '');
  const [parallel, setParallel] = useState(false);
  const current = withText.find((e) => e.id === active) ?? withText[0];
  const original = withText.find((e) => e.language === 'es');
  if (!current) return null;
  const tab = (e: Edition) => `tab-${e.id}`;
  return (
    <section aria-labelledby="reader-heading" className="mt-8">
      <h2 id="reader-heading" className="text-[1.5rem] mb-2">
        Read the poem
      </h2>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border">
        <div role="tablist" aria-label="Edition" className="flex flex-wrap gap-1">
          {withText.map((e) => (
            <button
              key={e.id}
              id={tab(e)}
              role="tab"
              type="button"
              aria-selected={e.id === current.id}
              aria-controls="poem-panel"
              tabIndex={e.id === current.id ? 0 : -1}
              className={`btn btn-sm ${e.id === current.id ? 'btn-primary' : ''}`}
              onClick={() => setActive(e.id)}
              onKeyDown={(ev) => {
                const i = withText.findIndex((x) => x.id === current.id);
                const next =
                  ev.key === 'ArrowRight'
                    ? withText[(i + 1) % withText.length]
                    : ev.key === 'ArrowLeft'
                      ? withText[(i - 1 + withText.length) % withText.length]
                      : null;
                if (next) {
                  ev.preventDefault();
                  setActive(next.id);
                  document.getElementById(tab(next))?.focus();
                }
              }}
            >
              {LANG[e.language]}
            </button>
          ))}
        </div>
        {original && current.language !== 'es' && (
          <label className="meta inline-flex items-center gap-2 pb-2 min-h-[44px]">
            <input
              type="checkbox"
              checked={parallel}
              onChange={(e) => setParallel(e.target.checked)}
              className="w-5 h-5 accent-[var(--color-burgundy)]"
            />
            Show beside the Spanish original
          </label>
        )}
      </div>
      <div id="poem-panel" role="tabpanel" aria-labelledby={tab(current)} className="pt-4">
        <p className="meta mt-0">
          {current.title}
          {current.translator ? `, translated by ${current.translator}` : ''} ({current.year}).{' '}
          {current.rights} Source: {current.sourceTitle}
          {current.url && (
            <>
              {' '}
              · <ExternalSource href={current.url}>source text</ExternalSource>
            </>
          )}
        </p>
        <AnimatePresence mode="wait" initial={false}>
          <m.div
            key={current.id + String(parallel)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.25, ease: EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            className={
              parallel && original && current.language !== 'es' ? 'grid md:grid-cols-2 gap-8' : ''
            }
          >
            {parallel && original && current.language !== 'es' && <Stanzas edition={original} />}
            <Stanzas edition={current} />
          </m.div>
        </AnimatePresence>
      </div>
    </section>
  );
}

function Stanzas({ edition }: { edition: Edition }) {
  return (
    <div lang={edition.language === 'tl' ? 'tl' : edition.language} className="font-serif">
      {edition.language === 'tl' && (
        <p className="meta">
          Bonifacio’s translation uses twenty-eight quatrains for Rizal’s fourteen stanzas; spelling
          follows the Wikisource transcription.
        </p>
      )}
      {edition.text!.map((s, i) => (
        <p key={i} className="whitespace-pre-line mb-5 leading-relaxed">
          {s}
        </p>
      ))}
    </div>
  );
}

export function WorkPage() {
  const { id = '' } = useParams();
  const q = useWork(id);
  if (
    q.isError &&
    q.error instanceof ApiError &&
    (q.error.status === 404 || q.error.status === 400)
  )
    return <NotFound />;
  const w = q.data?.data;
  return (
    <div className="wrap">
      <p className="meta pt-4 m-0">
        <Link to="/works">← Literary columns</Link>
      </p>
      {q.isPending && (
        <div className="pt-6">
          <SkeletonLines lines={10} />
        </div>
      )}
      {q.isError && (
        <ErrorState
          title="This work could not be loaded"
          error={q.error}
          onRetry={() => q.refetch()}
        />
      )}
      {w && (
        <article>
          <PageHeader
            eyebrow={`${w.genre} · ${w.dateLabel}`}
            title={w.title}
            aside={w.englishTitle}
          >
            <span lang="en">{w.summary}</span>
          </PageHeader>
          <InkDivider className="mb-6" />
          <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-10">
            <div className="min-w-0">
              <h2 className="text-[1.5rem] mt-0 mb-2">Historical context</h2>
              <div className="prose-rizal measure">
                {w.context.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <h2 className="text-[1.5rem] mt-8 mb-2">Significance</h2>
              <p className="measure">{w.significance}</p>

              {w.characters.length > 0 && (
                <section aria-labelledby="chars">
                  <h2 id="chars" className="text-[1.5rem] mt-8 mb-2">
                    Characters and readings
                  </h2>
                  <p className="meta">
                    Roles are drawn from the text. “Often read as” lines are interpretations, not
                    Rizal’s stated intentions.
                  </p>
                  <dl className="m-0">
                    {w.characters.map((c) => (
                      <div key={c.name} className="border-b border-border py-2">
                        <dt className="font-display text-lg">{c.name}</dt>
                        <dd className="m-0">
                          {c.role}
                          <span className="block meta">Interpretive reading: {c.allegory}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}

              {w.editions.some((e) => e.text) && <PoemReader editions={w.editions} />}

              {w.sections.length > 0 && (
                <section aria-labelledby="chapters" className="mt-8">
                  <h2 id="chapters" className="text-[1.5rem] mb-2">
                    Chapter guide
                  </h2>
                  <p className="meta">
                    {(() => {
                      const written = w.sections.filter((s) => s.summary).length;
                      const edition = w.editions.find((e) => e.language === 'en');
                      return (
                        <>
                          Chapter titles and summaries follow{' '}
                          {edition ? <cite>{edition.title}</cite> : 'the English translation'}
                          {edition?.translator ? ` (${edition.translator}, ${edition.year})` : ''}.
                          Each summary was written from that chapter’s text; the line number points
                          to the chapter in the cited Project Gutenberg edition.
                          {written < w.sections.length &&
                            ` ${written} of ${w.sections.length} chapter summaries are written so far.`}
                        </>
                      );
                    })()}
                  </p>
                  <ChapterCarousel sections={w.sections} />
                </section>
              )}
            </div>
            <aside className="flex flex-col gap-6">
              <section>
                <h2 className="eyebrow">Themes</h2>
                <ul className="m-0 pl-5">
                  {w.themes.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </section>
              <section>
                <h2 className="eyebrow">Editions</h2>
                <ul className="m-0 p-0 list-none flex flex-col gap-3">
                  {w.editions.map((e) => (
                    <li key={e.id} className="text-[1rem]">
                      <span className="font-semibold">{e.title}</span>
                      <span className="block meta">
                        {LANG[e.language]}
                        {e.translator ? ` · ${e.translator}` : ''} · {e.year}
                      </span>
                      <span className="block meta">{e.rights}</span>
                      {e.url && <ExternalSource href={e.url}>Read the full text</ExternalSource>}
                    </li>
                  ))}
                </ul>
              </section>
              {w.relatedEvents.length > 0 && (
                <section>
                  <h2 className="eyebrow">On the journey map</h2>
                  <ul className="m-0 p-0 list-none flex flex-col gap-1">
                    {w.relatedEvents.map((e) => (
                      <li key={e.id}>
                        <Link to={`/?event=${e.id}`}>{e.title}</Link>{' '}
                        <span className="meta">{e.dateLabel}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <CitationList citations={w.citations} />
              <SourceBadge meta={q.data?.meta} />
            </aside>
          </div>
        </article>
      )}
    </div>
  );
}
