import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { memberService } from '@/services/memberService';
import { Payment, PaymentDue, PaymentsModeInfo, User } from '@/types';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { CalendarClock, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { FileDropZone, UPLOAD_HINT, checkUpload } from '@/components/ui/file-drop';
import { PaymentLogos } from '@/components/payments/PaymentLogos';

const zmw = (n: number) => `ZMW ${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().slice(0, 10);
const longDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
// Renewal adds one year to whichever is later: the current end date or the day of payment (same rule as the server).
const newEndAfterRenewal = (endIso?: string | null) => {
  const base = endIso && new Date(endIso).getTime() > Date.now() ? new Date(endIso) : new Date();
  const d = new Date(base); d.setFullYear(d.getFullYear() + 1);
  return d.toISOString();
};

const METHODS = [
  { value: 'bank_transfer', label: 'Bank transfer or deposit' },
  { value: 'mobile_money', label: 'Mobile money' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

interface Props {
  user: User;
  mode: PaymentsModeInfo;
  payments: Payment[];
  /** Reload the member's payments after a report. */
  onReported: () => Promise<void> | void;
}

const statusView = (p: Payment): { label: string; cls: string; detail?: string } => {
  switch (p.status) {
    case 'reported': return { label: 'Waiting for confirmation', cls: 'bg-misa-pending-tint text-misa-pending-text', detail: 'Our finance team is checking this against MISA’s records.' };
    case 'completed': return { label: 'Confirmed', cls: 'bg-misa-success-tint text-misa-success', detail: p.receiptNumber ? `Receipt ${p.receiptNumber}` : undefined };
    case 'rejected': return { label: 'We could not find this payment', cls: 'bg-misa-danger-tint text-misa-danger', detail: p.rejectedReason || undefined };
    case 'cancelled': return { label: 'Cancelled', cls: 'bg-slate-100 text-misa-muted' };
    default: return { label: p.status, cls: 'bg-slate-100 text-misa-muted' };
  }
};

/**
 * Manual payments, member side.
 * - First payment (registration): how to pay, "I've paid" with proof, and the reports.
 * - Existing member: a status card (active until / ends in N days / expired). "Renew membership" is enabled from 30 days
 *   before the end date (and after it); only then do how-to-pay and the form appear, labelled as a renewal.
 * - While a report is waiting for finance, the form is hidden so the same payment cannot be sent twice.
 */
export const ManualPaymentSection = ({ user, mode, payments, onReported }: Props) => {
  const [due, setDue] = useState<PaymentDue | null>(null);
  const [dueError, setDueError] = useState(false);
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(today());
  const [method, setMethod] = useState('bank_transfer');
  const [detail, setDetail] = useState('');
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [renewing, setRenewing] = useState(false);
  const formRef = useRef<HTMLDivElement | null>(null);

  const loadDue = () => memberService.getPaymentDue().then((d) => { setDue(d); setDueError(false); setAmount((cur) => cur || (d.amountDue != null ? String(d.amountDue) : '')); }).catch(() => setDueError(true));
  useEffect(() => { loadDue(); }, []);

  const reports = payments.filter((p) => p.source === 'manual').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const pickFile = (f: File | null) => {
    setFileError('');
    if (!f) { setFile(null); return; }
    const problem = checkUpload(f);
    if (problem) { setFile(null); setFileError(problem); return; }
    setFile(f);
  };

  const numeric = Number(amount);
  const short = due?.amountDue != null && Number.isFinite(numeric) && numeric > 0 && Math.round(numeric * 100) < Math.round(due.amountDue * 100);
  const blocked = !!due && (!due.canReport || due.openReports >= due.maxOpenReports);
  const canSubmit = !!file && !blocked && Number.isFinite(numeric) && numeric > 0 && !short && !!paidOn && reference.trim().length >= 3 && !submitting;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !canSubmit) return;
    setSubmitting(true); setFormError('');
    try {
      await memberService.reportPayment({ amount: numeric, receivedAt: paidOn, method, methodDetail: detail.trim() || undefined, reference: reference.trim() }, file);
      toast.success('Thank you. Finance will check your payment and confirm it.');
      setReference(''); setDetail(''); setFile(null); setRenewing(false);
      await Promise.all([onReported(), loadDue()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The payment could not be reported.');
    } finally {
      setSubmitting(false);
    }
  };

  const isRenewal = due?.kind === 'renewal';
  const waiting = !!due && due.openReports > 0;
  const renewalOpen = !!due && (due.renewalOpen ?? true);
  const expired = !!due?.membershipExpired;
  // Registration: show how to pay and the form. Renewal: only after "Renew membership" was pressed.
  const showPayment = !!due && !waiting && (isRenewal ? renewalOpen && renewing : true);

  const reportAgain = (p: Payment) => {
    setAmount(String(p.amount)); setReference(''); setFile(null); setRenewing(true);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const startRenewal = () => {
    setRenewing(true);
    requestAnimationFrame(() => document.getElementById('how-to-pay')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const ref = user.memberNumber || `${user.firstName} ${user.lastName}`;

  return (
    <div id="manual-payment" className="scroll-mt-4 space-y-4">
      {due && isRenewal && (
        <Card className={cn('border bg-white', expired ? 'border-misa-danger/40' : renewalOpen ? 'border-misa-pending/40' : 'border-misa-success/30')}>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="flex min-w-0 items-start gap-3">
              {expired
                ? <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-misa-danger" />
                : renewalOpen
                  ? <CalendarClock aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-misa-pending-text" />
                  : <CheckCircle2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-misa-success" />}
              <div className="min-w-0">
                <p className="font-semibold text-misa-ink">
                  {expired
                    ? `Your membership expired on ${longDate(due.membershipEndDate)}`
                    : renewalOpen
                      ? `Your membership ends in ${due.daysLeft} day${due.daysLeft === 1 ? '' : 's'}`
                      : 'Your membership is active'}
                </p>
                <p className="text-sm text-misa-muted">
                  {expired
                    ? 'Your certificate is not valid until you renew. Your member number stays the same.'
                    : `Active until ${longDate(due.membershipEndDate)}`}
                  {due.memberNumber ? <> · Member ID <span className="font-medium text-misa-ink">{due.memberNumber}</span></> : null}
                </p>
                {!renewalOpen && due.renewalOpensAt && (
                  <p className="mt-1 text-sm text-misa-muted">Renewal opens on {longDate(due.renewalOpensAt)}, {due.renewalWindowDays ?? 30} days before your end date.</p>
                )}
                {waiting && <p className="mt-1 text-sm text-misa-pending-text">Your renewal payment is waiting for confirmation by finance.</p>}
              </div>
            </div>
            <Button
              type="button"
              onClick={startRenewal}
              disabled={!renewalOpen || waiting || renewing}
              variant={expired ? 'default' : renewalOpen ? 'default' : 'outline'}
              title={!renewalOpen && due.renewalOpensAt ? `Renewal opens on ${longDate(due.renewalOpensAt)}` : undefined}
            >
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
              Renew membership
            </Button>
          </CardContent>
        </Card>
      )}

      {due && !isRenewal && waiting && (
        <Card className="border border-misa-pending/40 bg-white">
          <CardContent className="flex items-start gap-3 p-5">
            <CalendarClock aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-misa-pending-text" />
            <div>
              <p className="font-semibold text-misa-ink">We have your payment report</p>
              <p className="text-sm text-misa-muted">Our finance team is checking it against MISA’s records. You will get an e-mail when it is confirmed, and your membership starts then.</p>
            </div>
          </CardContent>
        </Card>
      )}

      {showPayment && <>
      <Card id="how-to-pay" className="scroll-mt-4 border-misa-line bg-white">
        <CardHeader className="pb-3"><CardTitle className="text-base sm:text-lg text-misa-ink">How to pay</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {due?.amountDue != null && (
            <div className="rounded-lg border border-misa-line bg-misa-page px-4 py-3">
              <p className="text-xs text-misa-muted">{due.kind === 'renewal' ? 'Renewal fee' : 'Membership fee'}{due.isAssociate ? ' (associate rate)' : ''}</p>
              <p className="text-xl font-semibold tabular-nums text-misa-ink">{zmw(due.amountDue)}</p>
              {isRenewal && (
                <p className="mt-1 text-sm text-misa-muted">Once confirmed, your membership runs until <span className="font-medium text-misa-ink">{longDate(newEndAfterRenewal(due.membershipEndDate))}</span>.</p>
              )}
            </div>
          )}
          <PaymentLogos />
          {mode.instructions.trim() ? (
            <p className="whitespace-pre-wrap break-words text-sm text-misa-ink [overflow-wrap:anywhere]">{mode.instructions}</p>
          ) : (
            <p className="text-sm text-misa-muted">MISA has not added its payment details yet. Please contact MISA for the account to pay into.</p>
          )}
          <p className="rounded-md border border-misa-blue/20 bg-misa-info-tint/60 px-3 py-2 text-sm text-misa-ink">
            Write <strong className="break-all">{ref}</strong> as the payment reference, then come back here and tell us you have paid.
          </p>
        </CardContent>
      </Card>

      <div ref={formRef}>
        <Card className="border-misa-line bg-white">
          <CardHeader className="pb-3"><CardTitle className="text-base sm:text-lg text-misa-ink">{isRenewal ? 'I’ve paid my renewal' : 'I’ve paid'}</CardTitle></CardHeader>
          <CardContent>
            {dueError && <p role="alert" className="mb-3 rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">Your fee could not be loaded. Please refresh the page.</p>}
            {due && !due.canReport && <p className="mb-3 rounded-md border border-misa-pending/30 bg-misa-pending-tint px-3 py-2 text-sm text-misa-pending-text">You can pay once your application has been approved.</p>}
            {due && due.canReport && due.openReports >= due.maxOpenReports && <p className="mb-3 rounded-md border border-misa-pending/30 bg-misa-pending-tint px-3 py-2 text-sm text-misa-pending-text">You already have {due.maxOpenReports} payments waiting for confirmation. Please wait for finance to confirm them.</p>}
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" aria-busy={submitting}>
              <div className="space-y-2">
                <Label htmlFor="mp-amount">Amount paid (ZMW)</Label>
                <Input id="mp-amount" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={blocked} aria-describedby="mp-amount-hint" />
                <p id="mp-amount-hint" className={cn('text-xs', short ? 'text-misa-danger' : 'text-misa-muted')}>
                  {short && due?.amountDue != null ? `This is less than the fee (${zmw(due.amountDue)}).` : due?.amountDue != null ? `Fee: ${zmw(due.amountDue)}` : ' '}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mp-date">Date paid</Label>
                <Input id="mp-date" type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} disabled={blocked} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mp-method">How did you pay?</Label>
                <Select value={method} onValueChange={setMethod} disabled={blocked}>
                  <SelectTrigger id="mp-method"><SelectValue /></SelectTrigger>
                  <SelectContent>{METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mp-detail">Bank or network (optional)</Label>
                <Input id="mp-detail" maxLength={80} placeholder="e.g. Zanaco, MTN, Airtel" value={detail} onChange={(e) => setDetail(e.target.value)} disabled={blocked} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="mp-ref">Payment reference</Label>
                <Input id="mp-ref" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} disabled={blocked} aria-describedby="mp-ref-hint" />
                <p id="mp-ref-hint" className="text-xs text-misa-muted">The transaction or reference number on your bank or mobile-money confirmation.</p>
              </div>

              <div className="space-y-2 sm:col-span-2">
                <h3 id="mp-proof-heading" className="text-sm font-medium leading-none text-misa-ink">Proof of payment</h3>
                <p id="mp-proof-hint" className="text-sm text-misa-muted">
                  Upload a screenshot or photo that shows the amount, the date and the reference number: for example your bank app confirmation, a deposit slip, or the mobile-money confirmation message. {UPLOAD_HINT}.
                </p>
                <FileDropZone file={file} onFile={pickFile} disabled={blocked} labelledBy="mp-proof-heading" describedBy="mp-proof-hint" error={fileError} />
                {fileError && <p role="alert" className="text-sm text-misa-danger">{fileError}</p>}
              </div>

              {formError && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger sm:col-span-2">{formError}</p>}
              <div className="sm:col-span-2">
                <Button type="submit" disabled={!canSubmit}>{submitting ? 'Sending…' : 'Send for confirmation'}</Button>
                {!file && !blocked && <p className="mt-2 text-xs text-misa-muted">Add your proof of payment to send this.</p>}
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
      </>}

      {reports.length > 0 && (
        <Card className="border-misa-line bg-white">
          <CardHeader className="pb-3"><CardTitle className="text-base sm:text-lg text-misa-ink">My payment reports</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y divide-misa-line">
              {reports.map((p) => {
                const v = statusView(p);
                return (
                  <li key={p.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold tabular-nums text-misa-ink">{zmw(p.amount)} <span className="font-normal text-misa-muted">· {new Date(p.receivedAt || p.createdAt).toLocaleDateString()}{p.kind ? ` · ${p.kind === 'renewal' ? 'Renewal' : 'Registration'}` : ''}</span></p>
                      <p className="break-words text-xs text-misa-muted [overflow-wrap:anywhere]">Reference {p.reference || '—'}</p>
                      {v.detail && <p className="mt-1 break-words text-sm text-misa-ink">{v.detail}</p>}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium', v.cls)}>{v.label}</span>
                      {p.status === 'rejected' && !blocked && <Button size="sm" variant="outline" onClick={() => reportAgain(p)}>Report again</Button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
