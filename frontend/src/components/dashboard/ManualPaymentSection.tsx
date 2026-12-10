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
import { Upload } from 'lucide-react';

const zmw = (n: number) => `ZMW ${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().slice(0, 10);
const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = ['application/pdf', 'image/png', 'image/jpeg'];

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

/** Manual payments, member side: how to pay, "I've paid" with proof of payment, and what happened to each report. */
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
  const fileRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLDivElement | null>(null);

  const loadDue = () => memberService.getPaymentDue().then((d) => { setDue(d); setDueError(false); setAmount((cur) => cur || (d.amountDue != null ? String(d.amountDue) : '')); }).catch(() => setDueError(true));
  useEffect(() => { loadDue(); }, []);

  const reports = payments.filter((p) => p.source === 'manual').sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const pickFile = (f: File | null) => {
    setFileError('');
    if (!f) { setFile(null); return; }
    if (!ALLOWED.includes(f.type)) { setFile(null); setFileError('Please choose a PDF, JPG or PNG file.'); return; }
    if (f.size > MAX_BYTES) { setFile(null); setFileError('That file is larger than 10 MB. Please choose a smaller one.'); return; }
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
      setReference(''); setDetail(''); setFile(null); if (fileRef.current) fileRef.current.value = '';
      await Promise.all([onReported(), loadDue()]);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The payment could not be reported.');
    } finally {
      setSubmitting(false);
    }
  };

  const reportAgain = (p: Payment) => {
    setAmount(String(p.amount)); setReference(''); setFile(null); if (fileRef.current) fileRef.current.value = '';
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const ref = user.memberNumber || `${user.firstName} ${user.lastName}`;

  return (
    <div id="manual-payment" className="scroll-mt-4 space-y-4">
      <Card className="border-misa-line bg-white">
        <CardHeader className="pb-3"><CardTitle className="text-base sm:text-lg text-misa-ink">How to pay</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {due?.amountDue != null && (
            <div className="rounded-lg border border-misa-line bg-misa-page px-4 py-3">
              <p className="text-xs text-misa-muted">{due.kind === 'renewal' ? 'Renewal fee' : 'Membership fee'}{due.isAssociate ? ' (associate rate)' : ''}</p>
              <p className="text-xl font-semibold tabular-nums text-misa-ink">{zmw(due.amountDue)}</p>
            </div>
          )}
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
          <CardHeader className="pb-3"><CardTitle className="text-base sm:text-lg text-misa-ink">I’ve paid</CardTitle></CardHeader>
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
                  Upload a screenshot or photo that shows the amount, the date and the reference number: for example your bank app confirmation, a deposit slip, or the mobile-money confirmation message. PDF, JPG or PNG, up to 10 MB.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" variant="outline" onClick={() => fileRef.current?.click()} disabled={blocked}><Upload className="mr-2 h-4 w-4" />{file ? 'Choose a different file' : 'Choose file'}</Button>
                  <span className="min-w-0 break-all text-sm text-misa-ink">{file ? file.name : 'No file chosen'}</span>
                </div>
                <input ref={fileRef} type="file" className="sr-only" tabIndex={-1} accept="application/pdf,image/png,image/jpeg,.pdf,.png,.jpg,.jpeg" aria-labelledby="mp-proof-heading" aria-describedby="mp-proof-hint" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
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
                      <p className="text-sm font-semibold tabular-nums text-misa-ink">{zmw(p.amount)} <span className="font-normal text-misa-muted">· {new Date(p.receivedAt || p.createdAt).toLocaleDateString()}</span></p>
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
