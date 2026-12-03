import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { Check, RotateCcw, X } from 'lucide-react';
import { z } from 'zod';
import { evaluateResponseSchema, type EvaluateResponse, type PublicQuiz } from '@rizal/contracts';
import { CitationList } from '../../components/editorial/editorial';
import { ErrorState, SkeletonLines, SourceBadge } from '../../components/feedback/feedback';
import { AnimatedCounter, CompassLoader, EASE } from '../../components/motion/motion';
import { ApiError, postApi } from '../../lib/api';
import { useQuiz } from '../../lib/queries';
import { createStore } from '../../lib/storage';

const answerSchema = z.object({ optionId: z.string().optional(), text: z.string().max(120).optional() });
const itemSchema = evaluateResponseSchema.shape.items.element;
const quizProgressSchema = z.object({
  contentVersion: z.string(),
  answers: z.record(z.string(), answerSchema),
  checked: z.record(z.string(), itemSchema),
  result: evaluateResponseSchema.nullable(),
});
type QuizProgress = z.infer<typeof quizProgressSchema>;
export const studyStore = createStore('rizal:study:v1', 1, z.record(z.string(), quizProgressSchema));

function emptyProgress(version: string): QuizProgress {
  return { contentVersion: version, answers: {}, checked: {}, result: null };
}

/** Keep drafts whose question ids still exist after a content revision. */
function reconcile(saved: QuizProgress | undefined, quiz: PublicQuiz): QuizProgress {
  if (!saved) return emptyProgress(quiz.contentVersion);
  if (saved.contentVersion === quiz.contentVersion) return saved;
  const ids = new Set(quiz.questions.map((q) => q.id));
  return {
    ...emptyProgress(quiz.contentVersion),
    answers: Object.fromEntries(Object.entries(saved.answers).filter(([k]) => ids.has(k))),
  };
}

function describeError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0 || e.status >= 500) return 'The scoring service is waking up or unavailable. Your answers are saved in this browser; try again in a moment.';
    if (e.status === 409) return 'This quiz was updated since you started. Reload the questions; your saved answers are kept where the questions still match.';
    if (e.status === 429) return 'Too many checks in a short time. Please wait a moment.';
    return e.message;
  }
  return 'The answer could not be checked.';
}

export function QuizRunner({ quizId }: { quizId: string }) {
  const q = useQuiz(quizId);
  if (q.isPending) return <SkeletonLines lines={8} />;
  if (q.isError) return <ErrorState title="This quiz could not be loaded" error={q.error} onRetry={() => q.refetch()} />;
  return <QuizBody quiz={q.data.data} meta={q.data.meta} onReload={() => q.refetch()} />;
}

function QuizBody({ quiz, meta, onReload }: { quiz: PublicQuiz; meta: Parameters<typeof SourceBadge>[0]['meta']; onReload: () => void }) {
  const [progress, setProgress] = useState<QuizProgress>(() => reconcile(studyStore.read()?.[quiz.id], quiz));
  const [saveOk, setSaveOk] = useState(true);

  // Persist after every change; failures (blocked storage, quota) degrade to in-memory.
  useEffect(() => {
    const all = studyStore.read() ?? {};
    setSaveOk(studyStore.write({ ...all, [quiz.id]: progress }));
  }, [progress, quiz.id]);

  const evaluate = useMutation({
    mutationFn: (body: { mode: 'single' | 'full'; answers: { questionId: string; optionId?: string; text?: string }[] }) =>
      postApi(`/quizzes/${quiz.id}/evaluate`, { contentVersion: quiz.contentVersion, ...body }, evaluateResponseSchema),
    onSuccess: (res) => {
      // Saved only after a schema-valid authoritative response.
      const r: EvaluateResponse = res.data;
      setProgress((p) => ({
        ...p,
        checked: { ...p.checked, ...Object.fromEntries(r.items.filter((i) => i.answered || r.mode === 'full').map((i) => [i.questionId, i])) },
        result: r.mode === 'full' ? r : p.result,
      }));
    },
  });

  const answered = useMemo(
    () => quiz.questions.filter((qq) => progress.answers[qq.id]?.optionId || progress.answers[qq.id]?.text?.trim()).length,
    [quiz.questions, progress.answers],
  );

  const setAnswer = (qid: string, a: { optionId?: string; text?: string }) =>
    setProgress((p) => {
      const checked = { ...p.checked };
      delete checked[qid];
      return { ...p, answers: { ...p.answers, [qid]: a }, checked, result: null };
    });

  const toPayload = (qid: string) => {
    const a = progress.answers[qid];
    if (!a) return null;
    if (a.optionId) return { questionId: qid, optionId: a.optionId };
    if (a.text?.trim()) return { questionId: qid, text: a.text };
    return null;
  };

  const pending = evaluate.isPending;
  const versionConflict = evaluate.error instanceof ApiError && evaluate.error.status === 409;

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <p className="meta m-0">
          {answered} of {quiz.questions.length} answered · Unanswered questions count as incorrect when you submit the whole quiz.
        </p>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            if (window.confirm('Clear your answers and results for this quiz? Other quizzes are not affected.')) setProgress(emptyProgress(quiz.contentVersion));
          }}
        >
          <RotateCcw aria-hidden="true" size={15} /> Reset this quiz
        </button>
      </div>
      {!saveOk && <p className="meta border-l-4 border-burgundy pl-3">Your browser is not allowing local storage, so answers will be lost when you leave this page.</p>}

      <ol className="m-0 p-0 list-none flex flex-col gap-4">
        {quiz.questions.map((qq, i) => {
          const a = progress.answers[qq.id] ?? {};
          const c = progress.checked[qq.id];
          return (
            <li key={qq.id} className="panel p-4">
              <fieldset className="border-0 p-0 m-0" aria-describedby={c ? `fb-${qq.id}` : undefined}>
                <legend className="font-display text-lg mb-2">
                  <span className="meta mr-2">Q{i + 1}.</span>
                  {qq.prompt}
                </legend>
                {qq.kind === 'mcq' ? (
                  <div className="flex flex-col gap-1">
                    {qq.options!.map((o) => (
                      <label key={o.id} className={`flex items-center gap-3 min-h-[44px] px-3 border cursor-pointer ${a.optionId === o.id ? 'border-burgundy bg-parchment' : 'border-border-light'}`}>
                        <input
                          type="radio"
                          name={`q-${qq.id}`}
                          value={o.id}
                          checked={a.optionId === o.id}
                          onChange={() => setAnswer(qq.id, { optionId: o.id })}
                          className="w-5 h-5 accent-[var(--color-burgundy)]"
                        />
                        {o.label}
                      </label>
                    ))}
                  </div>
                ) : (
                  <label className="flex flex-col gap-1">
                    <span className="meta">Type your answer (spelling matters; accents are accepted where curated)</span>
                    <input
                      type="text"
                      className="field max-w-md"
                      maxLength={120}
                      autoComplete="off"
                      spellCheck={false}
                      value={a.text ?? ''}
                      onChange={(e) => setAnswer(qq.id, { text: e.target.value })}
                    />
                  </label>
                )}
              </fieldset>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={pending || !toPayload(qq.id)}
                  title={!toPayload(qq.id) ? 'Answer the question first' : undefined}
                  onClick={() => evaluate.mutate({ mode: 'single', answers: [toPayload(qq.id)!] })}
                >
                  Check answer
                </button>
                {!toPayload(qq.id) && <span className="meta">Answer to enable checking.</span>}
              </div>
              <AnimatePresence initial={false}>
                {c && (
                  <m.div
                    id={`fb-${qq.id}`}
                    role="status"
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE } }}
                    exit={{ opacity: 0 }}
                    className={`mt-3 border-l-4 pl-3 ${c.correct ? 'border-ink' : 'border-burgundy'}`}
                  >
                    <p className="m-0 font-semibold flex items-center gap-1">
                      {c.correct ? <Check aria-hidden="true" size={16} /> : <X aria-hidden="true" size={16} />}
                      {c.correct ? 'Correct.' : c.answered ? 'Not quite.' : 'Not answered.'}{' '}
                      {!c.correct && <span className="font-normal">Answer: {c.acceptedAnswer}</span>}
                    </p>
                    <p className="m-0 text-[0.9375rem]">{c.explanation}</p>
                    <CitationList citations={c.citations} title="Evidence" />
                  </m.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ol>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-primary"
          disabled={pending}
          onClick={() => evaluate.mutate({ mode: 'full', answers: quiz.questions.map((qq) => toPayload(qq.id)).filter((x): x is NonNullable<typeof x> => x !== null) })}
        >
          Submit the whole quiz
        </button>
        {pending && <CompassLoader label="Checking with the archive (a sleeping server can take up to a minute)…" />}
      </div>
      {evaluate.isError && (
        <div className="mt-3">
          <ErrorState title="Your answers could not be checked" onRetry={versionConflict ? undefined : () => evaluate.mutate(evaluate.variables!)}>
            <p className="m-0">{describeError(evaluate.error)}</p>
            {versionConflict && (
              <button type="button" className="btn" onClick={onReload}>
                Reload the questions
              </button>
            )}
          </ErrorState>
        </div>
      )}

      {progress.result && (
        <section aria-labelledby="result-heading" className="frame p-5 mt-6">
          <p className="eyebrow m-0">Result</p>
          <h3 id="result-heading" className="text-[2rem] m-0">
            <AnimatedCounter value={progress.result.score} /> / {progress.result.possible}
          </h3>
          <p className="meta">
            {progress.result.answered} of {progress.result.total} answered. Scored by the archive service; explanations and sources are shown under each question.
          </p>
        </section>
      )}
      <div className="mt-4">
        <SourceBadge meta={meta} />
      </div>
    </div>
  );
}
