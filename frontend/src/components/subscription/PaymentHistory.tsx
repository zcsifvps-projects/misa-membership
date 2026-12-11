import { RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Payment } from '@/types';
import { DataPagination } from '@/components/ui/data-pagination';
import { useClientPagination } from '@/hooks/usePagination';
import { methodText } from './PaymentStatusCard';
import { shortDate, zmw } from './format';

const STATUS: Record<string, { label: string; cls: string }> = {
  reported: { label: 'Pending verification', cls: 'bg-misa-pending-tint text-misa-pending-text' },
  pending: { label: 'Processing', cls: 'bg-misa-pending-tint text-misa-pending-text' },
  completed: { label: 'Verified', cls: 'bg-misa-success-tint text-misa-success' },
  rejected: { label: 'Not verified', cls: 'bg-misa-danger-tint text-misa-danger' },
  failed: { label: 'Failed', cls: 'bg-misa-danger-tint text-misa-danger' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-misa-muted' },
  refunded: { label: 'Refunded', cls: 'bg-slate-100 text-misa-muted' },
};

/**
 * Every payment and submission, newest first. Nothing is overwritten: a payment finance could not verify stays here
 * with their reason, next to the corrected one.
 */
export const PaymentHistory = ({ payments, onRecheck }: { payments: Payment[]; onRecheck?: (p: Payment) => void }) => {
  const sorted = [...payments].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const { pageItems, pagination } = useClientPagination(sorted, { storageKey: 'myPayments' });
  return (
    <section aria-labelledby="ph-title" className="rounded-xl border border-misa-line bg-white p-5 sm:p-6">
      <h3 id="ph-title" className="text-base font-semibold text-misa-ink sm:text-lg">Payment history</h3>
      <p className="mt-1 text-sm text-misa-muted">Every payment you have submitted or made, with its verification result.</p>
      {sorted.length === 0 ? (
        <p className="mt-4 text-sm text-misa-muted">No payments yet. When you submit one, it is listed here.</p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-misa-line">
            {pageItems.map((p) => {
              const s = STATUS[p.status] ?? { label: p.status, cls: 'bg-slate-100 text-misa-muted' };
              const kind = p.kind === 'renewal' ? 'Renewal' : p.kind === 'registration' ? 'Membership (first year)' : p.description;
              return (
                <li key={p.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-misa-ink">
                      <span className="tabular-nums">{zmw(p.amount)}</span>
                      <span className="font-normal text-misa-muted"> · {kind}</span>
                    </p>
                    <p className="break-words text-xs text-misa-muted [overflow-wrap:anywhere]">
                      Paid {shortDate(p.receivedAt || p.createdAt)}
                      {methodText(p) ? ` · ${methodText(p)}` : ''}
                      {p.reference || p.transactionId ? ` · Ref ${p.reference || p.transactionId}` : ''}
                      {p.receiptNumber ? ` · Receipt ${p.receiptNumber}` : ''}
                    </p>
                    {p.status === 'rejected' && p.rejectedReason && <p className="mt-1 break-words text-sm text-misa-ink"><span className="text-misa-muted">Finance: </span>{p.rejectedReason}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {p.status === 'pending' && p.source !== 'manual' && p.transactionId && onRecheck && (
                      <button type="button" onClick={() => onRecheck(p)} className="inline-flex items-center gap-1 text-xs font-medium text-misa-blue hover:underline">
                        <RefreshCw aria-hidden="true" className="h-3 w-3" /> Check again
                      </button>
                    )}
                    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-medium', s.cls)}>{s.label}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          {sorted.length > 10 && <DataPagination {...pagination} itemLabel="payments" className="mt-3" />}
        </>
      )}
    </section>
  );
};
