import { useEffect, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import * as m from 'motion/react-m';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { z } from 'zod';
import type { DilemmaDetail } from '@rizal/contracts';
import { CitationList, PageHeader } from '../../components/editorial/editorial';
import { ErrorState, SkeletonLines, SourceBadge } from '../../components/feedback/feedback';
import { EASE } from '../../components/motion/motion';
import { useDilemma, useDilemmas } from '../../lib/queries';
import { createStore } from '../../lib/storage';

export const dilemmaStore = createStore(
  'rizal:dilemmas:v1',
  1,
  z.record(z.string(), z.object({ version: z.number().int(), path: z.array(z.string()).max(50) })),
);

/** A saved path is used only if every step is a real choice in the current scenario version. */
export function validPath(d: DilemmaDetail, path: string[] | undefined): string[] {
  if (!path?.length || path[0] !== d.startNodeId) return [d.startNodeId];
  for (let i = 1; i < path.length; i++) {
    if (!d.choices.some((c) => c.fromNodeId === path[i - 1] && c.toNodeId === path[i])) return [d.startNodeId];
  }
  return path;
}

function Runner({ d }: { d: DilemmaDetail }) {
  const saved = dilemmaStore.read()?.[d.id];
  const [path, setPath] = useState<string[]>(() => (saved?.version === d.version ? validPath(d, saved.path) : [d.startNodeId]));
  // Focus the new step's heading once it mounts (after the exit animation), only after a user step.
  const pendingFocus = useRef(false);
  const headingRef = (el: HTMLHeadingElement | null) => {
    if (el && pendingFocus.current) {
      pendingFocus.current = false;
      el.focus();
    }
  };
  const go = (next: string[]) => {
    pendingFocus.current = true;
    setPath(next);
  };

  useEffect(() => {
    const all = dilemmaStore.read() ?? {};
    dilemmaStore.write({ ...all, [d.id]: { version: d.version, path } });
  }, [path, d.id, d.version]);

  const nodeId = path.at(-1)!;
  const node = d.nodes.find((n) => n.id === nodeId)!;
  const choices = d.choices.filter((c) => c.fromNodeId === nodeId);
  const lastChoice = path.length > 1 ? d.choices.find((c) => c.fromNodeId === path.at(-2) && c.toNodeId === nodeId) : undefined;

  return (
    <div>
      <p className="border-l-4 border-burgundy pl-3 meta">{d.disclaimer}</p>
      <section aria-labelledby="ctx" className="mb-5">
        <h3 id="ctx" className="eyebrow">
          Historical context · {d.setting}
        </h3>
        <div className="prose-rizal measure">
          {d.context.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </section>
      <p className="meta">
        Step {path.length} · {node.terminal ? 'Outcome' : 'Decision'}
      </p>
      <AnimatePresence mode="wait" initial={false}>
        <m.section
          key={nodeId}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}
          exit={{ opacity: 0, transition: { duration: 0.1 } }}
          className="frame p-5"
          aria-labelledby="node-title"
        >
          {lastChoice && <p className="meta mt-0 italic">{lastChoice.consequence}</p>}
          <h3 id="node-title" ref={headingRef} tabIndex={-1} className="text-[1.625rem] mt-0 outline-none">
            {node.title}
          </h3>
          <div className="prose-rizal measure">
            {node.narrative.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          {choices.length > 0 && (
            <div role="group" aria-label="Your choice" className="flex flex-col gap-2 mt-4">
              {choices.map((c) => (
                <button key={c.id} type="button" className="btn justify-start text-left whitespace-normal" onClick={() => go([...path, c.toNodeId])}>
                  {c.label}
                </button>
              ))}
            </div>
          )}
          {node.terminal && (
            <>
              {node.reflection && (
                <div className="mt-4 panel p-4">
                  <p className="eyebrow m-0">Reflect</p>
                  <p className="m-0">{node.reflection}</p>
                </div>
              )}
              <section aria-labelledby="actual" className="mt-5 border-t-[3px] border-double border-ink pt-3">
                <h4 id="actual" className="text-xl m-0 mb-2">
                  What actually happened
                </h4>
                <div className="prose-rizal measure">
                  {d.actualHistory.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
                <CitationList citations={d.citations} />
              </section>
            </>
          )}
        </m.section>
      </AnimatePresence>
      <div className="flex flex-wrap gap-2 mt-4">
        <button type="button" className="btn" disabled={path.length < 2} onClick={() => go(path.slice(0, -1))}>
          <ArrowLeft aria-hidden="true" size={16} /> Previous step
        </button>
        <button type="button" className="btn" disabled={path.length < 2} onClick={() => go([d.startNodeId])}>
          <RotateCcw aria-hidden="true" size={16} /> Restart scenario
        </button>
      </div>
    </div>
  );
}

function Scenario({ id }: { id: string }) {
  const q = useDilemma(id);
  if (q.isPending) return <SkeletonLines lines={8} />;
  if (q.isError) return <ErrorState title="This scenario could not be loaded" error={q.error} onRetry={() => q.refetch()} />;
  return (
    <>
      <Runner key={`${q.data.data.id}-${q.data.data.version}`} d={q.data.data} />
      <div className="mt-4">
        <SourceBadge meta={q.data.meta} />
      </div>
    </>
  );
}

export function DilemmasPage() {
  const list = useDilemmas();
  const [active, setActive] = useState<string | null>(null);
  const selected = active ?? list.data?.data[0]?.id ?? null;
  return (
    <div className="wrap">
      <PageHeader eyebrow="Decision dilemmas" title="At the crossroads">
        Step into a real moment of decision. The choices and their outcomes are hypothetical; the historical context and “what actually happened” are sourced.
      </PageHeader>
      {list.isPending && <SkeletonLines lines={4} />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data && (
        <div className="grid lg:grid-cols-[18rem_1fr] gap-8">
          <nav aria-label="Scenarios">
            <ul className="m-0 p-0 list-none flex flex-col gap-2">
              {list.data.data.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    aria-pressed={selected === d.id}
                    onClick={() => setActive(d.id)}
                    className={`w-full text-left p-3 border cursor-pointer ${selected === d.id ? 'border-burgundy bg-surface' : 'border-border bg-transparent hover:border-burgundy'}`}
                  >
                    <span className="eyebrow block">{d.setting}</span>
                    <span className="font-display text-lg block">{d.title}</span>
                    <span className="meta block">{d.summary}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <div>{selected && <Scenario key={selected} id={selected} />}</div>
        </div>
      )}
    </div>
  );
}
