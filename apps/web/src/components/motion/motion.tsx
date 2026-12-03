import { useEffect, useRef, type ReactNode } from 'react';
import {
  LazyMotion,
  MotionConfig,
  animate,
  useInView,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type Variants,
} from 'motion/react';
import * as m from 'motion/react-m';

/** Shared easing and durations (PLAN.md Section 7). */
export const EASE = [0.22, 1, 0.36, 1] as const;

const loadFeatures = () => import('./features').then((r) => r.default);

/**
 * Motion provider. domMax (needed for layoutId; domAnimation lacks layout features) is loaded
 * asynchronously; first-page content uses initial={false} paths so it is never hidden waiting for it.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={{ ease: EASE, duration: 0.25 }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

export const staggerGroup: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.05 } },
};
export const riseIn: Variants = {
  hidden: { opacity: 0, y: 10 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

/** Group-level editorial entrance once in view; static when reduced motion is requested. */
export function EditorialReveal({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'ul' | 'ol' }) {
  const reduce = useReducedMotion();
  const Comp = m[as];
  if (reduce) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }
  return (
    <Comp className={className} variants={staggerGroup} initial="hidden" whileInView="shown" viewport={{ once: true, margin: '0px 0px -10% 0px' }}>
      {children}
    </Comp>
  );
}

export function RevealItem({ children, className, as = 'div' }: { children: ReactNode; className?: string; as?: 'div' | 'li' | 'article' }) {
  const Comp = m[as];
  return (
    <Comp className={className} variants={riseIn}>
      {children}
    </Comp>
  );
}

/** Ink rule drawn from the left once; a static rule under reduced motion. */
export function InkDivider({ className = '' }: { className?: string }) {
  return (
    <m.div
      aria-hidden="true"
      className={`h-px bg-ink ${className}`}
      style={{ originX: 0 }}
      initial={{ scaleX: 0 }}
      whileInView={{ scaleX: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4, ease: EASE }}
    />
  );
}

/** Small compass shown only while something is genuinely loading. */
export function CompassLoader({ label }: { label: string }) {
  const reduce = useReducedMotion();
  return (
    <div role="status" className="flex items-center gap-3 meta">
      <m.svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        aria-hidden="true"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={reduce ? undefined : { duration: 6, ease: 'linear', repeat: Infinity }}
      >
        <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M16 4 L19 16 L16 28 L13 16 Z" fill="var(--color-burgundy)" />
        <circle cx="16" cy="16" r="2" fill="var(--color-surface)" />
      </m.svg>
      <span>{label}</span>
    </div>
  );
}

/** Animated score once; the final number is always the accessible value. */
export function AnimatedCounter({ value, className }: { value: number; className?: string }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const mv = useMotionValue(reduce ? value : 0);
  const rounded = useTransform(mv, (v) => Math.round(v));
  useEffect(() => {
    if (reduce || !inView) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.5, ease: EASE });
    return () => controls.stop();
  }, [inView, mv, reduce, value]);
  return (
    <span ref={ref} className={className}>
      <span aria-hidden="true">
        <m.span>{rounded}</m.span>
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
