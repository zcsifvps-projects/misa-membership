import { useCallback, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Coins, Clock, Download, Plus } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import { memberService } from '@/services/memberService';
import { PaymentSummary, StaffPayment } from '@/types';
import { RecordPaymentDialog, zmw } from './RecordPaymentDialog';
import { ProofViewer } from './ProofViewer';
import { cn } from '@/lib/utils';
import { DataPagination } from '@/components/ui/data-pagination';
import { useServerPagination } from '@/hooks/usePagination';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateOverview } from './overviewQueries';

interface PaymentsTabProps {
  /** finance records and confirms; admin reads everything and may cancel. */
  role: 'admin' | 'finance';
  /** Called after anything changes, so the menu badge can refresh. */
  onChanged?: () => void;
  /** Search the list opens with (e.g. a receipt number clicked on the overview). */
  initialSearch?: string;
}

const STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  completed: { label: 'Completed', cls: 'bg-misa-success-tint text-misa-success' },
  reported: { label: 'Waiting for confirmation', cls: 'bg-misa-pending-tint text-misa-pending-text' },
  pending: { label: 'Pending', cls: 'bg-misa-pending-tint text-misa-pending-text' },
  rejected: { label: 'Not found', cls: 'bg-misa-danger-tint text-misa-danger' },
  failed: { label: 'Failed', cls: 'bg-misa-danger-tint text-misa-danger' },
  cancelled: { label: 'Cancelled', cls: 'bg-slate-100 text-misa-muted' },
  refunded: { label: 'Refunded', cls: 'bg-slate-100 text-misa-muted' },
};
const StatusPill = ({ status }: { status: string }) => {
  const s = STATUS_LABELS[status] || { label: status, cls: 'bg-slate-100 text-misa-muted' };
  return <span className={cn('inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium', s.cls)}>{s.label}</span>;
};

const fmtDate = (v?: string | null) => (v ? new Date(v).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const nameOf = (p: StaffPayment) => [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || '—';
// The last 24 months as filter options ("December 2026"…), newest first.
const MONTH_OPTIONS = (() => {
  const out: { value: string; label: string }[] = [];
  const d = new Date(); d.setDate(1);
  for (let i = 0; i < 24; i++) {
    const y = d.getFullYear(); const m = d.getMonth();
    out.push({ value: `${y}-${String(m + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) });
    d.setMonth(m - 1);
  }
  return out;
})();
// Financial year containing `date` (or the one before, with offset -1), from Organisation settings' start month.
const financialYear = (startMonth: number, offset = 0, date = new Date()) => {
  const m0 = startMonth - 1;
  let y = date.getFullYear();
  if (date.getMonth() < m0) y -= 1;
  y += offset;
  const start = new Date(y, m0, 1);
  const end = new Date(y + 1, m0, 0); // last day before the next start
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const label = m0 === 0 ? `${y}` : `${y}/${String(y + 1).slice(2)}`;
  return { from: iso(start), to: iso(end), label };
};
const periodRange = (period: string, from: string, to: string, fyStart = 1): { from?: string; to?: string; description?: string; fileLabel?: string } => {
  if (period === 'fy-this' || period === 'fy-last') {
    const fy = financialYear(fyStart, period === 'fy-last' ? -1 : 0);
    return { from: fy.from, to: fy.to, description: `in financial year ${fy.label}`, fileLabel: `FY${fy.label.replace('/', '-')}` };
  }
  if (/^\d{4}-\d{2}$/.test(period)) {
    const [y, m] = period.split('-').map(Number);
    const last = new Date(y, m, 0).getDate();
    const label = new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
    return { from: `${period}-01`, to: `${period}-${String(last).padStart(2, '0')}`, description: `in ${label}`, fileLabel: period };
  }
  if (period === 'custom' && (from || to)) {
    const f = (v: string) => new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    return { from: from || undefined, to: to || undefined, description: from && to ? `from ${f(from)} to ${f(to)}` : from ? `from ${f(from)}` : `up to ${f(to)}`, fileLabel: `${from || 'start'}_to_${to || 'today'}` };
  }
  return {};
};

const kindLabel = (k?: string | null) => (k === 'registration' ? 'Registration' : k === 'renewal' ? 'Renewal' : '—');

export const PaymentsTab = ({ role, onChanged, initialSearch = '' }: PaymentsTabProps) => {
  const isFinance = role === 'finance';
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [queue, setQueue] = useState<StaffPayment[]>([]);
  const [sideError, setSideError] = useState('');
  const [search, setSearch] = useState(initialSearch);
  const [debounced, setDebounced] = useState(initialSearch.trim());
  const [source, setSource] = useState('all');
  const [status, setStatus] = useState('all');
  const [kind, setKind] = useState('all');
  // Period: payments belong to the month the money was RECEIVED (the date finance or the member entered), so a
  // month filter + Export CSV gives that month's takings.
  const [period, setPeriod] = useState('all');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [recordOpen, setRecordOpen] = useState(false);
  const [proofTarget, setProofTarget] = useState<StaffPayment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<StaffPayment | null>(null);
  const [cancelTarget, setCancelTarget] = useState<StaffPayment | null>(null);
  const [reason, setReason] = useState('');
  const [busyId, setBusyId] = useState('');
  const [dialogBusy, setDialogBusy] = useState(false);

  useEffect(() => { const t = setTimeout(() => setDebounced(search.trim()), 300); return () => clearTimeout(t); }, [search]);

  // Financial year start month comes from Organisation settings (admin), default January.
  const [fyStart, setFyStart] = useState(1);
  useEffect(() => { memberService.getOrgSettings().then((o) => setFyStart(o.financialYearStartMonth)).catch(() => {}); }, []);
  const range = useMemo(() => periodRange(period, customFrom, customTo, fyStart), [period, customFrom, customTo, fyStart]);
  const filters = useMemo(() => ({
    q: debounced || undefined,
    source: source === 'all' ? undefined : source,
    status: status === 'all' ? undefined : status,
    kind: kind === 'all' ? undefined : kind,
    from: range.from,
    to: range.to,
  }), [debounced, source, status, kind, range.from, range.to]);

  // "All payments" is paged on the server: search and filters go with every page request, and changing them
  // goes back to page 1. The export below still covers every matching payment.
  const fetchPage = useCallback(
    (page: number, pageSize: number) => memberService.getStaffPaymentsPage(filters, page, pageSize),
    [filters],
  );
  const list = useServerPagination<StaffPayment>(fetchPage, { resetKey: JSON.stringify(filters), storageKey: 'payments' });
  const rows = list.items;
  const loading = list.initialLoading;

  // Summary cards and the waiting queue (a short, bounded list) load separately from the paged table.
  const loadSide = useCallback(async () => {
    try {
      const [s, waiting] = await Promise.all([
        memberService.getPaymentSummary(),
        memberService.getStaffPayments({ status: 'reported' }),
      ]);
      setSummary(s); setQueue([...waiting].reverse()); // oldest first: first reported, first served
      setSideError('');
    } catch (e) {
      setSideError(e instanceof Error ? e.message : 'Payments could not be loaded.');
    }
  }, []);
  useEffect(() => { loadSide(); }, [loadSide]);

  const loadError = list.error || sideError;
  const load = useCallback(() => { loadSide(); list.reload(); }, [loadSide, list.reload]); // eslint-disable-line react-hooks/exhaustive-deps
  const queryClient = useQueryClient();
  const changed = () => { loadSide(); list.reload({ silent: true }); onChanged?.(); invalidateOverview(queryClient); };

  const confirm = async (p: StaffPayment) => {
    setBusyId(p.id);
    try {
      const r = await memberService.confirmPayment(p.id);
      toast({
        title: r.alreadyConfirmed ? 'Already confirmed' : `Confirmed (${r.payment.receiptNumber})`,
        description: r.membershipHeld ? 'The membership will start when an administrator approves the application.' : undefined,
      });
      changed();
    } catch (e) {
      toast({ title: 'Not confirmed', description: e instanceof Error ? e.message : 'Try again.', variant: 'destructive' });
    } finally {
      setBusyId('');
    }
  };

  const submitReason = async (mode: 'reject' | 'cancel') => {
    const target = mode === 'reject' ? rejectTarget : cancelTarget;
    if (!target) return;
    setDialogBusy(true);
    try {
      if (mode === 'reject') {
        await memberService.rejectPayment(target.id, reason.trim());
        toast({ title: 'Marked as not found', description: 'The member can see your note and report again.' });
      } else {
        const r = await memberService.cancelPayment(target.id, reason.trim());
        toast({
          title: 'Payment cancelled',
          description: r.membershipUnchanged ? 'The membership was not changed. Adjust it from the member’s profile if needed (listed under Manual changes).' : undefined,
        });
      }
      setRejectTarget(null); setCancelTarget(null); setReason('');
      changed();
    } catch (e) {
      toast({ title: 'Not saved', description: e instanceof Error ? e.message : 'Try again.', variant: 'destructive' });
    } finally {
      setDialogBusy(false);
    }
  };

  const exportCsv = async () => {
    try {
      const blob = await memberService.downloadPaymentsCsv(filters);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `misa-payments-${range.fileLabel || new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) {
      toast({ title: 'Export failed', description: e instanceof Error ? e.message : 'Try again.', variant: 'destructive' });
    }
  };

  const waiting = summary?.waiting ?? queue.length;
  const dialogOpen = !!rejectTarget || !!cancelTarget;
  const closeDialog = () => { setRejectTarget(null); setCancelTarget(null); setReason(''); };
  const minReason = cancelTarget ? 5 : 3;

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-misa-ink">Payments</h1>
          <p className="mt-1 text-sm text-misa-muted">
            {isFinance ? 'Record money received and confirm what members report.' : 'All membership payments. Finance records and confirms them; you can read everything and cancel with a reason.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={exportCsv}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
          {isFinance && <Button onClick={() => setRecordOpen(true)}><Plus className="mr-2 h-4 w-4" />Record payment</Button>}
        </div>
      </div>

      {isFinance && waiting > 0 && (
        <div role="status" className="rounded-lg border border-misa-pending/30 bg-misa-pending-tint px-4 py-3 text-sm font-medium text-misa-pending-text">
          Waiting for you: {waiting} payment{waiting === 1 ? '' : 's'} to confirm
        </div>
      )}

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-misa-danger/25 bg-misa-danger-tint px-4 py-3 text-sm text-misa-danger">
          <span>{loadError}</span><Button variant="outline" size="sm" className="bg-white" onClick={load}>Try again</Button>
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-4 sm:gap-6">
        <Card className="border-misa-line bg-white p-5">
          <div className="flex items-start justify-between gap-3"><span className="text-sm font-medium text-misa-muted">Received this month</span><Coins aria-hidden="true" className="h-5 w-5 text-misa-blue" /></div>
          <div className="mt-3 break-words text-2xl font-semibold tabular-nums tracking-tight text-misa-ink">{summary ? zmw(summary.monthTotal) : '—'}</div>
          <p className="mt-1 text-xs text-misa-muted">{summary ? `${summary.monthCount} payment${summary.monthCount === 1 ? '' : 's'}` : ' '}</p>
        </Card>
        <Card className="border-misa-line bg-white p-5">
          <div className="flex items-start justify-between gap-3"><span className="text-sm font-medium text-misa-muted">Waiting for confirmation</span><Clock aria-hidden="true" className="h-5 w-5 text-misa-pending" /></div>
          <div className="mt-3 text-2xl font-semibold tabular-nums tracking-tight text-misa-ink">{summary ? summary.waiting : '—'}</div>
          <p className="mt-1 text-xs text-misa-muted">Reported by members</p>
        </Card>
        <Card className="border-misa-line bg-white p-5">
          <div className="flex items-start justify-between gap-3"><span className="text-sm font-medium text-misa-muted">Total received</span><Coins aria-hidden="true" className="h-5 w-5 text-misa-success" /></div>
          <div className="mt-3 break-words text-2xl font-semibold tabular-nums tracking-tight text-misa-ink">{summary ? zmw(summary.totalReceived) : '—'}</div>
          <p className="mt-1 text-xs text-misa-muted">{summary ? `${summary.totalCount} completed` : ' '}</p>
        </Card>
      </div>

      {(isFinance || queue.length > 0) && (
        <Card className="border-misa-line bg-white">
          <CardHeader className="pb-3"><CardTitle className="text-base font-semibold text-misa-ink">Waiting for confirmation</CardTitle></CardHeader>
          <CardContent>
            {queue.length === 0 ? (
              <p className="py-3 text-center text-sm text-misa-muted">Nothing is waiting. Payments members report will appear here.</p>
            ) : (
              <ul className="divide-y divide-misa-line">
                {queue.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-misa-ink">{nameOf(p)} <span className="font-normal text-misa-muted">· {kindLabel(p.kind)}</span></p>
                      <p className="text-sm text-misa-ink tabular-nums">{zmw(p.amount)} <span className="text-misa-muted">· {p.paymentMethod}{p.methodDetail ? ` (${p.methodDetail})` : ''}</span></p>
                      <p className="break-words text-xs text-misa-muted [overflow-wrap:anywhere]">Reference <span className="font-mono">{p.reference || '—'}</span> · paid {fmtDate(p.receivedAt)} · reported {fmtDate(p.reportedAt || p.createdAt)}</p>
                    </div>
                    {isFinance ? (
                      <div className="flex shrink-0 flex-wrap gap-2">
                        {p.proofDocumentId && <Button size="sm" variant="outline" onClick={() => setProofTarget(p)}>View proof</Button>}
                        <Button size="sm" onClick={() => confirm(p)} disabled={busyId === p.id}>{busyId === p.id ? 'Confirming…' : 'Confirm'}</Button>
                        <Button size="sm" variant="outline" onClick={() => { setReason(''); setRejectTarget(p); }} disabled={busyId === p.id}>Can’t find it</Button>
                      </div>
                    ) : (
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {p.proofDocumentId && <Button size="sm" variant="outline" onClick={() => setProofTarget(p)}>View proof</Button>}
                        <span className="text-xs text-misa-muted">Finance will confirm</span>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      )}

      <Card className="min-w-0 border-misa-line bg-white">
        <CardHeader className="gap-3 pb-3">
          <CardTitle className="text-base font-semibold text-misa-ink">All payments</CardTitle>
          {/* Phones: search on its own line, then the filters two per row at full width. Desktop: one wrapping row. */}
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Input aria-label="Search payments" className="col-span-2 w-full sm:w-64" placeholder="Search member, reference, receipt…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={period} onValueChange={setPeriod}>
              <SelectTrigger aria-label="Period (date received)" className="w-full sm:w-[11rem]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All dates</SelectItem>
                <SelectItem value="fy-this">This financial year ({financialYear(fyStart).label})</SelectItem>
                <SelectItem value="fy-last">Last financial year ({financialYear(fyStart, -1).label})</SelectItem>
                {MONTH_OPTIONS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                <SelectItem value="custom">Custom range…</SelectItem>
              </SelectContent>
            </Select>
            <Select value={source} onValueChange={setSource}>
              <SelectTrigger aria-label="Source" className="w-full sm:w-[9.5rem]"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All sources</SelectItem><SelectItem value="manual">Manual</SelectItem><SelectItem value="online">Online (PrimePay)</SelectItem></SelectContent>
            </Select>
            <Select value={kind} onValueChange={setKind}>
              <SelectTrigger aria-label="Type" className="w-full sm:w-[9.5rem]"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All types</SelectItem><SelectItem value="registration">Registration</SelectItem><SelectItem value="renewal">Renewal</SelectItem></SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label="Status" className="w-full sm:w-[11rem]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {['completed', 'reported', 'rejected', 'cancelled', 'pending', 'failed'].map((s) => <SelectItem key={s} value={s}>{STATUS_LABELS[s].label}</SelectItem>)}
              </SelectContent>
            </Select>
            {period === 'custom' && (
              <div className="col-span-2 grid grid-cols-2 gap-2 sm:flex sm:items-center">
                <label className="space-y-1 text-xs text-misa-muted sm:flex sm:items-center sm:gap-2 sm:space-y-0">
                  <span>Received from</span>
                  <Input type="date" value={customFrom} max={customTo || undefined} onChange={(e) => setCustomFrom(e.target.value)} className="w-full sm:w-[10rem]" />
                </label>
                <label className="space-y-1 text-xs text-misa-muted sm:flex sm:items-center sm:gap-2 sm:space-y-0">
                  <span>to</span>
                  <Input type="date" value={customTo} min={customFrom || undefined} onChange={(e) => setCustomTo(e.target.value)} className="w-full sm:w-[10rem]" />
                </label>
              </div>
            )}
          </div>
          {range.from && <p className="text-xs text-misa-muted">Showing payments received {range.description}. Export CSV uses the same filters.</p>}
        </CardHeader>
        <CardContent>
          {loading ? (
            <p role="status" className="py-4 text-sm text-misa-muted">Loading payments…</p>
          ) : rows.length === 0 ? (
            <p className="py-4 text-center text-sm text-misa-muted">{loadError ? 'Payments could not be loaded.' : 'No payments match.'}</p>
          ) : (
            <>
            {/* Phones and small tablets: one card per payment, nothing cut off. */}
            <ul className={cn('divide-y divide-misa-line md:hidden transition-opacity duration-150', list.loading && 'opacity-60')} aria-busy={list.loading || undefined}>
              {rows.map((p) => {
                const cancelled = p.status === 'cancelled';
                return (
                  <li key={p.id} className="space-y-1.5 py-3 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className={cn('break-words font-semibold text-misa-ink', cancelled && 'line-through text-misa-muted')}>{nameOf(p)}</p>
                        <p className="text-xs text-misa-muted">{p.user?.memberNumber || p.user?.email || ''}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={cn('font-semibold tabular-nums text-misa-ink', cancelled && 'line-through text-misa-muted')}>{zmw(p.amount)}</p>
                        <StatusPill status={p.status} />
                      </div>
                    </div>
                    <p className="text-sm text-misa-muted">{fmtDate(p.receivedAt || p.createdAt)} · {kindLabel(p.kind)} · {p.paymentMethod}{p.source === 'online' ? ' · Online' : ''}</p>
                    <p className="text-xs text-misa-muted [overflow-wrap:anywhere]">Ref <span className="font-mono text-misa-ink">{p.reference || p.transactionId || '—'}</span>{p.receiptNumber ? <> · Receipt <span className="font-mono text-misa-ink">{p.receiptNumber}</span></> : null}</p>
                    {p.overpaidBy ? <p className="text-xs text-misa-pending-text">Overpaid by {zmw(p.overpaidBy)}</p> : null}
                    {cancelled && <p className="text-xs text-misa-muted">Cancelled by {p.cancelledByName || 'an administrator'} on {fmtDate(p.cancelledAt)}: {p.cancelReason}</p>}
                    {p.status === 'rejected' && p.rejectedReason && <p className="text-xs text-misa-muted">{p.rejectedReason}</p>}
                    {(p.proofDocumentId || (!isFinance && !cancelled)) && (
                      <div className="flex flex-wrap gap-2 pt-1">
                        {p.proofDocumentId && <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => setProofTarget(p)}>View proof</Button>}
                        {!isFinance && !cancelled && <Button size="sm" variant="outline" className="h-8 text-xs text-misa-danger" onClick={() => { setReason(''); setCancelTarget(p); }}>Cancel payment</Button>}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <div className={cn('hidden overflow-x-auto transition-opacity duration-150 md:block', list.loading && 'opacity-60')} aria-busy={list.loading || undefined}>
              <table className="w-full min-w-[56rem] text-sm">
                <thead>
                  <tr className="border-b border-misa-line text-left text-misa-muted">
                    {['Date received', 'Member', 'Type', 'Amount', 'Method', 'Source', 'Reference', 'Recorded by', 'Receipt no.', 'Status'].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => {
                    const cancelled = p.status === 'cancelled';
                    const strike = cancelled ? 'line-through text-misa-muted' : '';
                    return (
                      <tr key={p.id} className="border-b border-misa-line align-top last:border-0">
                        <td className={cn('whitespace-nowrap py-3 pr-4', strike)}>{fmtDate(p.receivedAt || p.createdAt)}</td>
                        <td className={cn('py-3 pr-4', strike)}><div className="font-medium">{nameOf(p)}</div><div className="text-xs text-misa-muted">{p.user?.memberNumber || p.user?.email || ''}</div></td>
                        <td className={cn('whitespace-nowrap py-3 pr-4', strike)}>{kindLabel(p.kind)}</td>
                        <td className={cn('whitespace-nowrap py-3 pr-4 tabular-nums', strike)}>{zmw(p.amount)}{p.overpaidBy ? <div className="text-xs text-misa-pending-text no-underline">Overpaid by {zmw(p.overpaidBy)}</div> : null}</td>
                        <td className={cn('py-3 pr-4', strike)}>{p.paymentMethod}</td>
                        <td className={cn('whitespace-nowrap py-3 pr-4', strike)}>{p.source === 'manual' ? 'Manual' : 'Online (PrimePay)'}</td>
                        <td className={cn('py-3 pr-4 font-mono text-xs [overflow-wrap:anywhere]', strike)}>{p.reference || p.transactionId || '—'}</td>
                        <td className={cn('py-3 pr-4', strike)}>{p.source === 'online' ? 'Automatic' : p.recordedByName || p.confirmedByName || 'Member report'}</td>
                        <td className={cn('whitespace-nowrap py-3 pr-4 font-mono text-xs', strike)}>{p.receiptNumber || '—'}</td>
                        <td className="py-3 pr-4">
                          <StatusPill status={p.status} />
                          {p.proofDocumentId && <Button size="sm" variant="ghost" className="-ml-2 mt-1 block h-7 px-2 text-xs text-misa-blue" onClick={() => setProofTarget(p)}>View proof</Button>}
                          {cancelled && <p className="mt-1 max-w-[16rem] text-xs text-misa-muted">By {p.cancelledByName || 'an administrator'} on {fmtDate(p.cancelledAt)}: {p.cancelReason}</p>}
                          {p.status === 'rejected' && p.rejectedReason && <p className="mt-1 max-w-[16rem] text-xs text-misa-muted">{p.rejectedReason}</p>}
                          {!isFinance && !cancelled && (
                            <Button size="sm" variant="ghost" className="-ml-2 mt-1 h-7 px-2 text-xs text-misa-danger hover:bg-misa-danger-tint hover:text-misa-danger" onClick={() => { setReason(''); setCancelTarget(p); }}>Cancel payment</Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <DataPagination {...list.pagination} busy={list.loading} itemLabel="payments" />
            </>
          )}
        </CardContent>
      </Card>

      <ProofViewer docId={proofTarget?.proofDocumentId ?? null} mimeType={proofTarget?.proofMimeType} onClose={() => setProofTarget(null)} />

      {isFinance && <RecordPaymentDialog open={recordOpen} onOpenChange={setRecordOpen} onRecorded={changed} />}

      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) closeDialog(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{cancelTarget ? 'Cancel this payment?' : 'We could not find this payment'}</DialogTitle>
            <DialogDescription>
              {cancelTarget
                ? 'The row stays in the list, crossed out, with your name, the date and your reason. The membership is not changed automatically.'
                : 'The member will see your note and can report the payment again.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="pay-reason">{cancelTarget ? 'Reason (required)' : 'Note for the member (required)'}</Label>
            <Textarea id="pay-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={cancelTarget ? 'e.g. Recorded against the wrong member' : 'e.g. No deposit with this reference appears on the bank statement'} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialog} disabled={dialogBusy}>Back</Button>
            <Button variant={cancelTarget ? 'destructive' : 'default'} disabled={dialogBusy || reason.trim().length < minReason} onClick={() => submitReason(cancelTarget ? 'cancel' : 'reject')}>
              {dialogBusy ? 'Saving…' : cancelTarget ? 'Cancel payment' : 'Mark as not found'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
