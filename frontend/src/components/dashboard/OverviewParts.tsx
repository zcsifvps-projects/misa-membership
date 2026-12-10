import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/** Shared pieces of the admin overview cards, so both cards line up exactly. */

/** "View all →": navy, blue with an underline on hover, the arrow moves 2px. Same size and weight everywhere. */
export const ViewAllLink = ({ to, label = 'View all', className, onDark = false }: { to: string; label?: string; className?: string; onDark?: boolean }) => (
  <Link
    to={to}
    className={cn(
      'group/va inline-flex shrink-0 items-center gap-1 rounded-sm text-sm font-medium underline-offset-4 transition-colors duration-150 ease-out-strong',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
      onDark
        ? 'text-white/85 hover:text-white hover:underline focus-visible:ring-white focus-visible:ring-offset-misa-navy'
        : 'text-misa-navy hover:text-misa-blue hover:underline focus-visible:ring-misa-blue',
      className,
    )}
  >
    {label}
    <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 transition-transform duration-150 ease-out-strong group-hover/va:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover/va:translate-x-0" />
  </Link>
);

/** White overview card: heading left, View all right, compact body. Grows only with its rows (max 3–4), never scrolls. */
export const OverviewSectionCard = ({ title, action, children, className }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={cn('flex h-full min-w-0 flex-col rounded-lg border border-misa-line bg-white shadow-sm', className)}>
    <header className="flex items-center justify-between gap-3 px-5 pb-2 pt-5">
      <h2 className="text-base font-semibold leading-6 text-misa-ink">{title}</h2>
      {action}
    </header>
    <div className="min-w-0 px-5 pb-4">{children}</div>
  </section>
);

/**
 * One clickable record. The light #F5F7FA background appears on hover (real pointers only) and on press (touch);
 * the row never moves or changes size. Rows are separated by thin dividers from the parent list.
 */
export const OverviewRowLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link
    to={to}
    className={cn(
      '-mx-2 flex min-w-0 items-start gap-3 rounded-md px-2 py-3 transition-colors duration-150 ease-out-strong',
      '[@media(hover:hover)_and_(pointer:fine)]:hover:bg-misa-page active:bg-misa-page',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-misa-blue',
    )}
  >
    {children}
  </Link>
);

/** List wrapper: subtle dividers between records, none above the first or below the last. */
export const OverviewRows = ({ children, label }: { children: ReactNode; label: string }) => (
  <ul aria-label={label} className="divide-y divide-misa-line">{children}</ul>
);

export const OverviewRowsSkeleton = ({ rows, label }: { rows: number; label: string }) => (
  <div role="status" aria-label={label} className="divide-y divide-misa-line">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-start gap-3 py-3">
        <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
        <div className="min-w-0 flex-1 space-y-2 pt-0.5">
          <Skeleton className="h-3.5 w-36 max-w-full" />
          <Skeleton className="h-3 w-48 max-w-full" />
          <Skeleton className="h-3 w-28 max-w-full" />
        </div>
      </div>
    ))}
  </div>
);

export const OverviewEmpty = ({ children }: { children: ReactNode }) => (
  <p className="py-6 text-center text-sm text-misa-muted">{children}</p>
);

export const OverviewError = ({ children, onRetry }: { children: ReactNode; onRetry: () => void }) => (
  <div role="alert" className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-misa-danger/20 bg-misa-danger-tint px-3 py-2.5 text-sm text-misa-danger">
    <span>{children}</span>
    <button type="button" onClick={onRetry} className="rounded-md border border-misa-line bg-white px-2.5 py-1 text-xs font-medium text-misa-ink hover:bg-misa-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue">
      Try again
    </button>
  </div>
);

/** "8 Dec 2026" */
export const shortDate = (value?: string | null) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
};
