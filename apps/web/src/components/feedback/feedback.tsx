import type { ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import type { Meta } from '@rizal/contracts';
import { ApiError } from '../../lib/api';

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong while loading this part of the archive.';
}

export function ErrorState({
  title = 'This section could not be loaded',
  error,
  onRetry,
  children,
}: {
  title?: string;
  error?: unknown;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  return (
    <div role="alert" className="panel p-5 flex flex-col gap-3 items-start">
      <div className="flex items-center gap-2">
        <AlertTriangle aria-hidden="true" size={18} className="text-burgundy" />
        <h2 className="text-xl m-0">{title}</h2>
      </div>
      {error !== undefined && <p className="meta m-0">{errorMessage(error)}</p>}
      {children}
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          <RotateCcw aria-hidden="true" size={16} /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel p-5 flex flex-col gap-2 items-start" role="status">
      <h2 className="text-xl m-0">{title}</h2>
      {children && <div className="meta">{children}</div>}
      {action}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton ${className}`} />;
}

export function SkeletonLines({ lines = 4 }: { lines?: number }) {
  return (
    <div aria-hidden="true" className="flex flex-col gap-2">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={`h-4 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />
      ))}
    </div>
  );
}

/** Honest provenance: snapshot copies are never labelled as live API results. */
export function SourceBadge({ meta }: { meta: Meta | undefined }) {
  if (!meta) return null;
  return (
    <p className="meta m-0" aria-live="polite">
      {meta.source === 'snapshot'
        ? 'Showing the published archive copy; the live service is waking or unavailable.'
        : 'Live archive service.'}
      {meta.releaseStatus === 'draft' && <> · Draft edition, awaiting editorial review.</>}
    </p>
  );
}
