import { useState } from 'react';
import { Link } from 'react-router';
import type { StudyGuide } from '@rizal/contracts';
import { CitationList, Disclosure, PageHeader } from '../../components/editorial/editorial';
import { EmptyState, ErrorState, SkeletonLines, SourceBadge } from '../../components/feedback/feedback';
import { EditorialReveal, RevealItem } from '../../components/motion/motion';
import { useGuides, useQuizzes } from '../../lib/queries';
import { QuizRunner } from './QuizRunner';

const KIND_LABEL: Record<StudyGuide['sections'][number]['kind'], string> = {
  guide: 'Study guide',
  discussion: 'Discussion — open questions, no single correct answer',
  relevance: 'Present-day interpretation',
  reflection: 'Team reflection',
};

function GuideSection({ section }: { section: StudyGuide['sections'][number] }) {
  return (
    <section className={`py-3 ${section.kind === 'relevance' ? 'border-l-4 border-sepia pl-3' : ''}`}>
      <p className="eyebrow m-0">{KIND_LABEL[section.kind]}</p>
      <h4 className="text-xl mt-1 mb-2">{section.heading}</h4>
      {section.kind === 'discussion' ? (
        <ol className="m-0 pl-5 flex flex-col gap-2 measure">
          {section.body.map((b, i) => (
            <li key={i}>{b}</li>
          ))}
        </ol>
      ) : (
        <div className="prose-rizal measure">
          {section.body.map((b, i) => (
            <p key={i}>{b}</p>
          ))}
        </div>
      )}
      <CitationList citations={section.citations} />
    </section>
  );
}

export function StudyPage() {
  const guides = useGuides();
  const quizzes = useQuizzes();
  const [quizId, setQuizId] = useState<string | null>(null);
  const reflections = guides.data?.data.flatMap((g) => g.sections.filter((s) => s.kind === 'reflection')) ?? [];

  return (
    <div className="wrap">
      <PageHeader eyebrow="Civic literacy" title="Study portal">
        Guides and chapter breakdowns, open discussion prompts, and quizzes scored by the archive with explained, sourced answers. Your progress stays in this browser.
      </PageHeader>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-10">
        <section aria-labelledby="guides-heading">
          <h2 id="guides-heading" className="text-[1.75rem] border-b-[3px] border-double border-ink pb-1">
            Study guides
          </h2>
          {guides.isPending && <SkeletonLines lines={8} />}
          {guides.isError && <ErrorState error={guides.error} onRetry={() => guides.refetch()} />}
          {guides.data && (
            <EditorialReveal as="ul" className="m-0 p-0 list-none">
              {guides.data.data.map((g) => (
                <RevealItem as="li" key={g.id} className="border-b border-border py-2">
                  <Disclosure
                    summary={
                      <span>
                        <span className="eyebrow block">{g.topic}</span>
                        <span className="font-display text-xl block">{g.title}</span>
                        <span className="meta block">{g.summary}</span>
                      </span>
                    }
                  >
                    {g.workId && (
                      <p className="meta">
                        Full chapter list: <Link to={`/works/${g.workId}`}>open the work</Link>
                      </p>
                    )}
                    {g.sections.map((s) => (
                      <GuideSection key={s.id} section={s} />
                    ))}
                  </Disclosure>
                </RevealItem>
              ))}
            </EditorialReveal>
          )}

          <h2 className="text-[1.75rem] border-b-[3px] border-double border-ink pb-1 mt-10">Team reflections</h2>
          {reflections.length ? (
            reflections.map((r) => <GuideSection key={r.id} section={r} />)
          ) : (
            <EmptyState title="Reflections are being written">
              Team reflections will be published under their authors’ names once written and approved. None are generated for them.
            </EmptyState>
          )}
          <div className="mt-4">
            <SourceBadge meta={guides.data?.meta} />
          </div>
        </section>

        <section aria-labelledby="quiz-heading">
          <h2 id="quiz-heading" className="text-[1.75rem] border-b-[3px] border-double border-ink pb-1">
            Quizzes
          </h2>
          {quizzes.isPending && <SkeletonLines lines={4} />}
          {quizzes.isError && <ErrorState error={quizzes.error} onRetry={() => quizzes.refetch()} />}
          {quizzes.data && (
            <div role="group" aria-label="Choose a quiz" className="flex flex-wrap gap-2 mb-5">
              {quizzes.data.data.map((qz) => (
                <button key={qz.id} type="button" className="btn" aria-pressed={quizId === qz.id} onClick={() => setQuizId(qz.id)}>
                  {qz.title} · {qz.questionCount}
                </button>
              ))}
            </div>
          )}
          {quizId ? (
            <QuizRunner key={quizId} quizId={quizId} />
          ) : (
            quizzes.data && <p className="meta">Choose a quiz to begin. Each answer is checked by the archive service and explained with its source.</p>
          )}
        </section>
      </div>
    </div>
  );
}
