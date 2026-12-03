import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ExternalLink } from 'lucide-react';
import { Link, useLocation } from 'react-router';
import type { Citation, ClaimVariant } from '@rizal/contracts';

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Rizal Reimagined` : 'Rizal Reimagined';
  }, [title]);
}

/**
 * After a pathname change the AppShell records a pending focus request; the new page's heading
 * takes focus when it mounts (which may be after its data loads), never the outgoing page's.
 */
export const routeFocus = { pending: null as string | null };

/** Page heading that receives focus after route changes. */
export function PageHeader({ eyebrow, title, children, aside }: { eyebrow: string; title: string; children?: ReactNode; aside?: ReactNode }) {
  useDocumentTitle(title);
  const ref = useRef<HTMLHeadingElement>(null);
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (routeFocus.pending === pathname && !hash) {
      routeFocus.pending = null;
      ref.current?.focus({ preventScroll: true });
    }
  }, [pathname, hash]);
  return (
    <header className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 pt-4 md:pt-6 pb-3 md:pb-4">
      <div className="max-w-3xl">
        <p className="eyebrow m-0">{eyebrow}</p>
        <h1 ref={ref} id="page-heading" tabIndex={-1} className="text-[2rem] md:text-[2.75rem] mt-1 mb-2 outline-none">
          {title}
        </h1>
        {children && <div className="text-muted text-[1rem] leading-snug md:text-lg md:leading-normal">{children}</div>}
      </div>
      {aside && <div className="meta lg:text-right hidden lg:block shrink-0">{aside}</div>}
    </header>
  );
}

export function CitationList({ citations, title = 'Sources' }: { citations: Citation[]; title?: string }) {
  if (!citations.length) return null;
  return (
    <section aria-label={title} className="mt-4">
      <h3 className="eyebrow m-0 mb-2">{title}</h3>
      <ol className="m-0 pl-5 flex flex-col gap-2 text-[0.9375rem] leading-snug">
        {citations.map((c, i) => (
          <li key={`${c.sourceId}-${i}`}>
            <Link to={`/references#ref-${c.sourceId}`} className="font-semibold">
              {c.sourceTitle}
            </Link>
            <span className="meta">, {c.locator}</span>
            <span className="block meta">Supports: {c.claim}</span>
            {c.excerpt && <q className="block italic text-muted">{c.excerpt}</q>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function VariantList({ variants }: { variants: ClaimVariant[] }) {
  if (!variants.length) return null;
  return (
    <section aria-label="Alternative accounts" className="mt-4 border-l-4 border-burgundy pl-3">
      <h3 className="eyebrow m-0 mb-1">Alternative accounts</h3>
      <ul className="m-0 pl-4 flex flex-col gap-2 text-[0.9375rem]">
        {variants.map((v) => (
          <li key={`${v.claimKey}-${v.sourceId}`}>
            {v.alternative}{' '}
            <span className="meta">
              ({v.sourceTitle}, {v.locator})
            </span>
            <span className="block meta">{v.note}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ExternalSource({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
      {children}
      <ExternalLink aria-hidden="true" size={14} />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}

/** Accessible disclosure with a real button and region. */
export function Disclosure({ summary, children, defaultOpen = false, onOpen }: { summary: ReactNode; children: ReactNode; defaultOpen?: boolean; onOpen?: () => void }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <div>
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 text-left bg-transparent border-0 p-0 cursor-pointer min-h-[44px]"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          setOpen((o) => !o);
          if (!open) onOpen?.();
        }}
      >
        <span className="flex-1">{summary}</span>
        <ChevronDown aria-hidden="true" size={20} className={`mt-1 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={panelId} hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}
