import { useEffect, useRef, useState } from 'react';
import { routeFocus } from '../components/editorial/editorial';
import { Link, NavLink, ScrollRestoration, useLocation, useOutlet } from 'react-router';
import { AnimatePresence, LayoutGroup, useIsPresent } from 'motion/react';
import * as m from 'motion/react-m';
import { Menu, X } from 'lucide-react';
import { EASE } from '../components/motion/motion';
import { wakeApi } from '../lib/api';

export const NAV = [
  { to: '/', label: 'Journey', end: true },
  { to: '/biography', label: 'Biography' },
  { to: '/works', label: 'Literary Works' },
  { to: '/study', label: 'Study Portal' },
  { to: '/dilemmas', label: 'Dilemmas' },
  { to: '/references', label: 'References' },
];

function NavItems({ onNavigate, idPrefix }: { onNavigate?: () => void; idPrefix: string }) {
  return (
    <LayoutGroup id={idPrefix}>
      {NAV.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `relative inline-flex items-center min-h-[44px] px-1 font-sans text-[0.875rem] font-bold uppercase tracking-[0.08em] whitespace-nowrap no-underline ${
              isActive ? 'text-burgundy' : 'text-ink hover:text-burgundy'
            }`
          }
        >
          {({ isActive }) => (
            <>
              {n.label}
              {isActive && (
                <m.span
                  layoutId={`${idPrefix}-underline`}
                  className="absolute left-1 right-1 bottom-2 h-[2px] bg-burgundy"
                  transition={{ duration: 0.2, ease: EASE }}
                />
              )}
            </>
          )}
        </NavLink>
      ))}
    </LayoutGroup>
  );
}

function Masthead() {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const location = useLocation();

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  useEffect(() => setOpen(false), [location.pathname]);

  return (
    <header className="wrap pt-3 md:pt-5">
      <div className="rule-double border-b border-b-border flex items-center justify-between gap-4 py-2 md:py-3">
        <Link to="/" className="no-underline text-ink hover:text-ink">
          <span className="block font-display font-bold text-[1.5rem] md:text-[1.75rem] leading-none tracking-[-0.02em]">
            Rizal Reimagined
          </span>
          <span className="hidden sm:block font-sans text-[0.8125rem] tracking-[0.12em] whitespace-nowrap text-muted mt-1">
            THE LIFE, WRITINGS &amp; LEGACY OF JOSÉ RIZAL
          </span>
        </Link>
        <nav aria-label="Main" className="hidden min-[85rem]:flex items-center gap-x-5">
          <NavItems idPrefix="desktop" />
        </nav>
        <button
          ref={triggerRef}
          type="button"
          className="btn min-[85rem]:hidden"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
        >
          <Menu aria-hidden="true" size={18} /> Menu
        </button>
      </div>
      <dialog
        ref={dialogRef}
        className="m-0 ml-auto h-[100dvh] max-h-none w-[min(22rem,100vw)] border-0 border-l border-border bg-surface p-0 text-ink backdrop:bg-ink/50"
        aria-label="Site menu"
        onClose={() => {
          setOpen(false);
          triggerRef.current?.focus();
        }}
      >
        <div className="flex items-center justify-between p-4 border-b border-border">
          <span className="font-display text-xl font-bold">Contents</span>
          <button type="button" className="btn" onClick={() => setOpen(false)}>
            <X aria-hidden="true" size={18} /> Close
          </button>
        </div>
        <nav aria-label="Main" className="flex flex-col p-4 gap-1">
          <NavItems idPrefix="mobile" onNavigate={() => setOpen(false)} />
        </nav>
      </dialog>
    </header>
  );
}

function Footer() {
  return (
    <footer className="wrap mt-16 mb-8">
      <div className="rule-double pt-4 flex flex-col md:flex-row md:justify-between gap-2 meta">
        <Link to="/references">Sources &amp; credits</Link>
        <span>Created by Lomugdang - Asis - Rendal</span>
      </div>
    </footer>
  );
}

/** Outgoing page stays visible briefly but is inert and hidden from assistive technology. */
function PageFrame({ children }: { children: React.ReactNode }) {
  const isPresent = useIsPresent();
  return (
    <m.div
      inert={!isPresent}
      aria-hidden={!isPresent || undefined}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE } }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
    >
      {children}
    </m.div>
  );
}

export function AppShell() {
  const location = useLocation();
  const outlet = useOutlet();
  const lastPath = useRef(location.pathname);

  useEffect(() => wakeApi(), []);

  // Route change (pathname only): the new page's heading takes focus when it mounts. Query changes never do this.
  useEffect(() => {
    if (lastPath.current === location.pathname) return;
    lastPath.current = location.pathname;
    routeFocus.pending = location.pathname;
  }, [location.pathname]);

  return (
    <>
      <a href="#main" className="sr-only-focusable btn btn-primary fixed left-4 top-4 z-50">
        Skip to content
      </a>
      <Masthead />
      <main id="main" className="relative">
        {/* Keyed by pathname only: query/hash changes (event selection, filters) never trigger page transitions. */}
        <AnimatePresence mode="popLayout" initial={false}>
          <PageFrame key={location.pathname}>{outlet}</PageFrame>
        </AnimatePresence>
      </main>
      <Footer />
      <ScrollRestoration getKey={(loc) => loc.pathname} />
    </>
  );
}
