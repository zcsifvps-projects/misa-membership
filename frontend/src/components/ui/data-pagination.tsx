import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
export const DEFAULT_PAGE_SIZE = 10;

export interface DataPaginationProps {
  /** Current page, 1-based. */
  page: number;
  pageSize: number;
  /** Total number of records across all pages (after search and filters). */
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  pageSizeOptions?: number[];
  /** What the rows are, for screen readers: "members", "payments"… */
  itemLabel?: string;
  /** True while the next page is loading: controls stay visible but cannot be pressed twice. */
  busy?: boolean;
  /** Drop the top divider when the footer sits directly under a list that already ends in one. */
  bordered?: boolean;
  className?: string;
}

const navButton =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-misa-line bg-white text-misa-ink ' +
  'transition-colors duration-150 ease-out-strong ' +
  '[@media(hover:hover)_and_(pointer:fine)]:hover:border-misa-blue/40 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-misa-page ' +
  'active:bg-misa-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue focus-visible:ring-offset-1 ' +
  'disabled:cursor-not-allowed disabled:border-misa-line disabled:bg-white disabled:text-misa-muted/40';

/**
 * The one pagination footer used across the app.
 * Left: "Rows per page [10]" | "1 to 10 of 26". Right: « ‹ Page 1 of 3 › ».
 * It wraps onto two lines on narrow screens (navigation stays right-aligned) and never scrolls sideways.
 */
export const DataPagination = ({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  itemLabel = 'records',
  busy = false,
  bordered = true,
  className,
}: DataPaginationProps) => {
  if (total <= 0) return null;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const from = (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const atStart = current <= 1;
  const atEnd = current >= totalPages;
  const go = (p: number) => { if (!busy && p !== current && p >= 1 && p <= totalPages) onPageChange(p); };
  const sizes = pageSizeOptions.includes(pageSize) ? pageSizeOptions : [...pageSizeOptions, pageSize].sort((a, b) => a - b);
  const fmt = (n: number) => n.toLocaleString();

  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-3 text-sm text-misa-muted',
        bordered && 'mt-3 border-t border-misa-line',
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
        <label className="flex items-center gap-2 whitespace-nowrap">
          <span className="hidden sm:inline">Rows per page</span>
          <span className="sr-only sm:hidden">Rows per page</span>
          <Select value={String(pageSize)} onValueChange={(v) => onPageSizeChange(Number(v))}>
            <SelectTrigger
              aria-label={`Rows per page, ${pageSize}`}
              className="h-8 w-[4.5rem] rounded-lg border-misa-line bg-white px-2.5 text-sm text-misa-ink focus:ring-misa-blue focus:ring-offset-1"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="min-w-[4.5rem] rounded-lg">
              {sizes.map((n) => (
                <SelectItem key={n} value={String(n)} className="rounded-md">{n}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <span aria-hidden="true" className="hidden h-4 w-px bg-misa-line sm:block" />
        <span aria-live="polite" className="whitespace-nowrap tabular-nums">
          {fmt(from)} to {fmt(to)} of {fmt(total)}
          <span className="sr-only"> {itemLabel}</span>
        </span>
      </div>

      <nav aria-label={`Pages of ${itemLabel}`} className="ml-auto flex items-center gap-1" aria-busy={busy || undefined}>
        <button type="button" className={navButton} onClick={() => go(1)} disabled={atStart || busy} aria-label="First page">
          <ChevronsLeft aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" className={navButton} onClick={() => go(current - 1)} disabled={atStart || busy} aria-label="Previous page">
          <ChevronLeft aria-hidden="true" className="h-4 w-4" />
        </button>
        <span className="min-w-[6.5rem] whitespace-nowrap px-2 text-center tabular-nums text-misa-ink" aria-current="page">
          Page {fmt(current)} <span className="text-misa-muted">of {fmt(totalPages)}</span>
        </span>
        <button type="button" className={navButton} onClick={() => go(current + 1)} disabled={atEnd || busy} aria-label="Next page">
          <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </button>
        <button type="button" className={navButton} onClick={() => go(totalPages)} disabled={atEnd || busy} aria-label="Last page">
          <ChevronsRight aria-hidden="true" className="h-4 w-4" />
        </button>
      </nav>
    </div>
  );
};
