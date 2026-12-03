import { Link } from 'react-router';
import { useScroll, useSpring } from 'motion/react';
import * as m from 'motion/react-m';
import { MapPin } from 'lucide-react';
import { CitationList, Disclosure, PageHeader, VariantList } from '../../components/editorial/editorial';
import { ErrorState, SkeletonLines } from '../../components/feedback/feedback';
import { EditorialReveal, RevealItem } from '../../components/motion/motion';
import { useEventDetail, useJourney } from '../../lib/queries';
import { StatusChip } from '../journey/dispatch/Dispatch';

function EventNarrative({ id }: { id: string }) {
  const q = useEventDetail(id);
  if (q.isPending) return <SkeletonLines lines={4} />;
  if (q.isError) return <ErrorState title="Narrative unavailable" error={q.error} onRetry={() => q.refetch()} />;
  const ev = q.data.data;
  return (
    <div className="pt-2 pb-4">
      <div className="prose-rizal measure">
        {ev.narrative.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
      <p className="measure meta mt-3">
        <span className="font-semibold text-ink">Why it matters: </span>
        {ev.significance}
      </p>
      <VariantList variants={ev.variants} />
      <CitationList citations={ev.citations} />
      <Link to={`/?event=${ev.id}`} className="btn btn-sm mt-3">
        <MapPin aria-hidden="true" size={15} /> Show on the journey map
      </Link>
    </div>
  );
}

export function BiographyPage() {
  const q = useJourney();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 200, damping: 40, restDelta: 0.001 });

  return (
    <div className="wrap">
      <m.div aria-hidden="true" className="fixed left-0 right-0 top-0 h-[3px] bg-burgundy z-40" style={{ scaleX: progress, originX: 0 }} />
      <PageHeader eyebrow="The life · 1861–1896" title="Biography & milestones">
        From childhood in Calamba to Bagumbayan, in seven chapters. Expand any milestone for the full narrative and its sources, or open it on the map.
      </PageHeader>
      {q.isPending && <SkeletonLines lines={10} />}
      {q.isError && <ErrorState title="The chronology could not be loaded" error={q.error} onRetry={() => q.refetch()} />}
      {q.data && (
        <div className="grid lg:grid-cols-[14rem_1fr] gap-8">
          <nav aria-label="Chapters" className="hidden lg:block">
            <ol className="sticky top-6 m-0 p-0 list-none flex flex-col gap-1 border-l border-border pl-3">
              {q.data.data.periods.map((p) => (
                <li key={p.id}>
                  <a href={`#chapter-${p.id}`} className="no-underline text-ink hover:text-burgundy font-sans text-sm">
                    <span className="meta block">
                      {p.startYear}–{p.endYear}
                    </span>
                    {p.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          <div>
            {q.data.data.periods.map((p, i) => {
              const items = q.data.data.events.filter((e) => e.periodIds[0] === p.id);
              return (
                <EditorialReveal as="section" key={p.id} className="mb-10">
                  <RevealItem>
                    <p className="eyebrow m-0" id={`chapter-${p.id}`}>
                      Chapter {i + 1} · {p.startYear}–{p.endYear}
                    </p>
                    <h2 className="text-[1.875rem] mt-1 mb-1">{p.title}</h2>
                    <p className="text-muted mt-0 measure">{p.description}</p>
                  </RevealItem>
                  <ol className="m-0 p-0 list-none border-t border-ink">
                    {items.map((e) => (
                      <RevealItem as="li" key={e.id} className="border-b border-border py-2">
                        <Disclosure
                          summary={
                            <span className="grid sm:grid-cols-[9rem_1fr] gap-x-4">
                              <span className="meta pt-1">{e.dateLabel}</span>
                              <span>
                                <span className="font-display text-xl block">{e.title}</span>
                                <span className="block text-base text-muted">{e.summary}</span>
                                <StatusChip status={e.verificationStatus} />
                              </span>
                            </span>
                          }
                        >
                          <div className="sm:pl-[10rem]">
                            <EventNarrative id={e.id} />
                          </div>
                        </Disclosure>
                      </RevealItem>
                    ))}
                  </ol>
                </EditorialReveal>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
