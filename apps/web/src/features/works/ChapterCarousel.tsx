import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { WorkSection } from '@rizal/contracts';

const chapterName = (s: WorkSection) =>
  s.label === 'Epilogue' ? 'Epilogue' : `Chapter ${s.number}`;

/**
 * Chapter guide as a sliding window: a horizontal, snap-scrolling strip of chapter cards.
 * Previous/Next move one window, the select jumps to any chapter, and the strip itself
 * scrolls with touch, trackpad or the arrow keys once focused.
 */
export function ChapterCarousel({ sections }: { sections: WorkSection[] }) {
  const trackRef = useRef<HTMLOListElement>(null);
  const reduce = !!useReducedMotion();
  const [view, setView] = useState({ first: 0, last: 0 });

  // Which cards are in view, from the track's scroll position and card stride.
  const measure = useCallback(() => {
    const track = trackRef.current;
    const cards = track?.children;
    if (!track || !cards || cards.length === 0) return;
    const first = cards[0] as HTMLElement;
    const stride =
      cards.length > 1
        ? (cards[1] as HTMLElement).offsetLeft - first.offsetLeft
        : first.offsetWidth;
    if (stride <= 0) return;
    const start = Math.round(track.scrollLeft / stride);
    const perView = Math.max(
      1,
      Math.round((track.clientWidth + (stride - first.offsetWidth)) / stride),
    );
    const next = {
      first: Math.min(start, sections.length - 1),
      last: Math.min(start + perView - 1, sections.length - 1),
    };
    setView((v) => (v.first === next.first && v.last === next.last ? v : next));
  }, [sections.length]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    measure();
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(measure, 60);
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(track);
    return () => {
      clearTimeout(t);
      track.removeEventListener('scroll', onScroll);
      ro?.disconnect();
    };
  }, [measure]);

  const scrollToIndex = (i: number, smooth = true) => {
    const track = trackRef.current;
    const card = track?.children[Math.max(0, Math.min(i, sections.length - 1))] as
      HTMLElement | undefined;
    if (!track || !card) return;
    const left = card.offsetLeft - (track.children[0] as HTMLElement).offsetLeft;
    if (typeof track.scrollTo === 'function')
      track.scrollTo({ left, behavior: reduce || !smooth ? 'instant' : 'smooth' });
    else track.scrollLeft = left;
  };
  const perView = view.last - view.first + 1;
  const atStart = view.first <= 0;
  const atEnd = view.last >= sections.length - 1;
  const range =
    view.first === view.last
      ? `${chapterName(sections[view.first]!)} of ${sections.length}`
      : `${chapterName(sections[view.first]!)}–${sections[view.last]!.label === 'Epilogue' ? 'Epilogue' : sections[view.last]!.number} of ${sections.length}`;

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-1" role="group" aria-label="Move through chapters">
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Previous chapters"
            disabled={atStart}
            onClick={() => scrollToIndex(view.first - perView)}
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </button>
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Next chapters"
            disabled={atEnd}
            onClick={() => scrollToIndex(view.first + perView)}
          >
            <ChevronRight aria-hidden="true" size={18} />
          </button>
          <p className="meta m-0 ml-2" aria-live="polite" aria-atomic="true">
            {range}
          </p>
        </div>
        <label className="flex w-full sm:w-auto items-center gap-2 meta">
          <span className="whitespace-nowrap">Go to</span>
          <select
            className="field !min-h-[40px] !py-1 min-w-0 flex-1 sm:flex-none sm:max-w-[16rem]"
            value={view.first}
            onChange={(e) => scrollToIndex(Number(e.target.value), false)}
          >
            {sections.map((s, i) => (
              <option key={s.id} value={i}>
                {s.label === 'Epilogue' ? 'Epilogue' : `${s.number}. ${s.title}`}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ol
        ref={trackRef}
        tabIndex={0}
        aria-label="Chapters (scroll sideways or use the arrow keys)"
        className="scroll-x relative flex gap-4 m-0 p-0 pb-3 list-none snap-x snap-mandatory focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-burgundy"
      >
        {sections.map((s, i) => (
          <li
            key={s.id}
            aria-label={`${chapterName(s)}: ${s.title}`}
            className="panel snap-start shrink-0 w-[85%] sm:w-[calc((100%-1rem)/2)] p-4 flex flex-col"
          >
            <p className="eyebrow m-0">
              {chapterName(s)} <span className="sr-only">of {sections.length}</span>
              <span
                aria-hidden="true"
                className="text-muted font-normal tracking-normal normal-case"
              >
                {' '}
                · {i + 1}/{sections.length}
              </span>
            </p>
            <h3 className="text-[1.25rem] mt-1 mb-2">{s.title}</h3>
            {s.summary ? (
              <p className="m-0 text-[1rem] leading-relaxed">{s.summary}</p>
            ) : (
              <p className="m-0 meta">Summary pending.</p>
            )}
            {s.summary && s.locator && <p className="meta m-0 mt-auto pt-3">{s.locator}</p>}
          </li>
        ))}
      </ol>

      <div className="h-1 bg-border-light" aria-hidden="true">
        <div
          className="h-1 bg-burgundy transition-[width,margin] duration-300 motion-reduce:transition-none"
          style={{
            marginLeft: `${(view.first / sections.length) * 100}%`,
            width: `${((view.last - view.first + 1) / sections.length) * 100}%`,
          }}
        />
      </div>
    </div>
  );
}
