import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FileDropZone, UPLOAD_HINT, checkUpload } from '@/components/ui/file-drop';
import { memberService } from '@/services/memberService';
import type { Payment, PaymentAccountPublic, PaymentDue } from '@/types';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Send } from 'lucide-react';
import { todayLocal, zmw } from './format';

/** Used only when MISA has not set up any payment methods yet. */
const GENERIC_METHODS = [
  { value: 'bank_transfer', label: 'Bank transfer or deposit' },
  { value: 'mobile_money', label: 'Mobile money' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

const optionLabel = (a: PaymentAccountPublic) => (a.type === 'bank' && a.bankName ? `${a.label} · ${a.bankName}` : a.label);
const networkOf = (a: PaymentAccountPublic) => (a.type === 'bank' ? a.bankName : a.label);

type Field = 'amount' | 'reason' | 'date' | 'method' | 'reference' | 'file';

interface Props {
  due: PaymentDue;
  accounts: PaymentAccountPublic[];
  /** A payment finance could not verify: its amount and method are filled in again. */
  retry?: Payment;
  title: string;
  /** Shown as a numbered step (matches "1. Make your payment"). */
  step?: number;
  onSubmitted: () => Promise<void> | void;
}

/**
 * "Confirm your payment": one form for first payments, renewals and expired memberships. The amount is the fee
 * (changing it needs a reason); the method is one of MISA's configured methods and fills in the bank or network.
 * If something is wrong, everything typed stays in place and the problem is shown next to the field.
 */
export const PaymentConfirmationForm = ({ due, accounts, retry, title, step, onSubmitted }: Props) => {
  const fee = due.amountDue;
  const initialAccount = retry ? accounts.find((a) => networkOf(a) === retry.methodDetail)?.id ?? '' : accounts.length === 1 ? accounts[0].id : '';
  const retryDifferent = !!retry && fee != null && Math.round(retry.amount * 100) !== Math.round(fee * 100);
  const [editAmount, setEditAmount] = useState(retryDifferent);
  const [amount, setAmount] = useState(retry ? String(retry.amount) : fee != null ? String(fee) : '');
  const [reason, setReason] = useState('');
  const [paidOn, setPaidOn] = useState(todayLocal());
  const [accountId, setAccountId] = useState(initialAccount);
  const [generic, setGeneric] = useState('bank_transfer');
  const [detail, setDetail] = useState('');
  const [reference, setReference] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);

  const account = accounts.find((a) => a.id === accountId);
  const blocked = !due.canReport || due.openReports >= due.maxOpenReports;
  const numeric = editAmount || fee == null ? Number(amount) : fee;
  const different = fee != null && Number.isFinite(numeric) && Math.round(numeric * 100) !== Math.round(fee * 100);

  const validate = (): Partial<Record<Field, string>> => {
    const e: Partial<Record<Field, string>> = {};
    if (!Number.isFinite(numeric) || numeric <= 0) e.amount = 'Enter the amount you paid.';
    else if (fee != null && Math.round(numeric * 100) < Math.round(fee * 100)) e.amount = `This is less than the fee of ${zmw(fee)}. If you paid in parts, contact MISA.`;
    if (different && reason.trim().length < 5) e.reason = 'Say why the amount is different (at least 5 characters).';
    if (!paidOn) e.date = 'Choose the date you paid.';
    else if (paidOn > todayLocal()) e.date = 'The date paid cannot be in the future.';
    if (accounts.length > 0 && !account) e.method = 'Choose which payment method you used.';
    if (reference.trim().length < 3) e.reference = 'Enter the transaction reference from your bank or mobile-money confirmation.';
    if (!file) e.file = 'Upload your proof of payment.';
    return e;
  };

  const focusFirst = (e: Partial<Record<Field, string>>) => {
    const order: Field[] = ['amount', 'reason', 'date', 'method', 'reference', 'file'];
    const first = order.find((k) => e[k]);
    if (first) requestAnimationFrame(() => (formRef.current?.querySelector(`[data-field="${first}"]`) as HTMLElement | null)?.focus());
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (blocked || submitting) return;
    const e = validate();
    setErrors(e); setFormError('');
    if (Object.keys(e).length) { focusFirst(e); return; }
    setSubmitting(true);
    try {
      await memberService.reportPayment({
        amount: numeric, receivedAt: paidOn, reference: reference.trim(),
        ...(account ? { accountId: account.id } : { method: generic, methodDetail: detail.trim() || undefined }),
        ...(different ? { amountReason: reason.trim() } : {}),
      }, file!);
      toast.success('Payment submitted. Finance will verify it and e-mail you.');
      await onSubmitted();
    } catch (err) {
      // Nothing is cleared: the member fixes the one thing and sends again.
      setFormError(err instanceof Error ? err.message : 'Your payment could not be submitted. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const err = (k: Field) => errors[k] && <p id={`pc-${k}-error`} className="text-sm text-misa-danger">{errors[k]}</p>;
  const invalid = (k: Field) => (errors[k] ? { 'aria-invalid': true, 'aria-describedby': `pc-${k}-error` } : {});
  const clear = (k: Field) => errors[k] && setErrors((p) => ({ ...p, [k]: undefined }));
  const networkValue = useMemo(() => (account ? networkOf(account) : ''), [account]);

  return (
    <section aria-labelledby="pc-title" className="rounded-xl border border-misa-line bg-white p-5 sm:p-6">
      <div className="flex items-start gap-3">
        {step != null && <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-misa-navy text-sm font-semibold text-white">{step}</span>}
        <div className="min-w-0">
          <h3 id="pc-title" className="text-base font-semibold text-misa-ink sm:text-lg">{title}</h3>
          <p className="text-sm text-misa-muted">Enter the details of your transaction and upload proof of payment.</p>
        </div>
      </div>

      {!due.canReport && <p className="mt-4 rounded-md border border-misa-pending/30 bg-misa-pending-tint px-3 py-2 text-sm text-misa-pending-text">You can pay once your application has been approved.</p>}
      {due.canReport && due.openReports >= due.maxOpenReports && <p className="mt-4 rounded-md border border-misa-pending/30 bg-misa-pending-tint px-3 py-2 text-sm text-misa-pending-text">You already have {due.maxOpenReports} payments waiting for verification. Please wait for finance to check them.</p>}

      <form ref={formRef} onSubmit={submit} noValidate className="mt-5 grid gap-x-4 gap-y-5 sm:grid-cols-2" aria-busy={submitting}>
        <div className="space-y-2">
          <Label htmlFor="pc-amount">Amount paid (ZMW)</Label>
          {editAmount || fee == null ? (
            <Input id="pc-amount" data-field="amount" type="number" inputMode="decimal" min="0" step="0.01" value={amount}
              onChange={(e) => { setAmount(e.target.value); clear('amount'); }} disabled={blocked} {...invalid('amount')} />
          ) : (
            <div id="pc-amount" data-field="amount" tabIndex={-1} className="flex h-10 items-center rounded-md border border-misa-line bg-misa-page px-3 text-sm font-semibold tabular-nums text-misa-ink">{zmw(fee)}</div>
          )}
          {err('amount')}
          {fee != null && !blocked && (
            <button type="button" className="text-xs font-medium text-misa-blue underline-offset-2 hover:underline"
              onClick={() => { const next = !editAmount; setEditAmount(next); if (!next) { setAmount(String(fee)); setReason(''); setErrors((p) => ({ ...p, amount: undefined, reason: undefined })); } }}>
              {editAmount ? `Use the fee (${zmw(fee)})` : 'I paid a different amount'}
            </button>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pc-date">Date paid</Label>
          <Input id="pc-date" data-field="date" type="date" max={todayLocal()} value={paidOn} onChange={(e) => { setPaidOn(e.target.value); clear('date'); }} disabled={blocked} {...invalid('date')} />
          {err('date')}
        </div>

        {editAmount && different && (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="pc-reason">Why is the amount different?</Label>
            <Textarea id="pc-reason" data-field="reason" rows={2} maxLength={500} placeholder="For example: paid for two years, or bank charges were added"
              value={reason} onChange={(e) => { setReason(e.target.value); clear('reason'); }} disabled={blocked} {...invalid('reason')} />
            {err('reason')}
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="pc-method">Payment method</Label>
          {accounts.length > 0 ? (
            <Select value={accountId} onValueChange={(v) => { setAccountId(v); clear('method'); }} disabled={blocked}>
              <SelectTrigger id="pc-method" data-field="method" {...invalid('method')}><SelectValue placeholder="Select payment method" /></SelectTrigger>
              <SelectContent>{accounts.map((a) => <SelectItem key={a.id} value={a.id}>{optionLabel(a)}</SelectItem>)}</SelectContent>
            </Select>
          ) : (
            <Select value={generic} onValueChange={setGeneric} disabled={blocked}>
              <SelectTrigger id="pc-method" data-field="method"><SelectValue /></SelectTrigger>
              <SelectContent>{GENERIC_METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
            </Select>
          )}
          {err('method')}
        </div>

        <div className="space-y-2">
          <Label htmlFor="pc-network">Bank or network</Label>
          {accounts.length > 0 ? (
            <>
              <Input id="pc-network" readOnly tabIndex={-1} value={networkValue} placeholder="Filled in from the method you choose" className="bg-misa-page" aria-describedby="pc-network-hint" />
              <p id="pc-network-hint" className="sr-only">Filled in automatically from the payment method.</p>
            </>
          ) : (
            <Input id="pc-network" maxLength={80} placeholder="e.g. Zanaco, MTN, Airtel" value={detail} onChange={(e) => setDetail(e.target.value)} disabled={blocked} />
          )}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="pc-ref">Transaction reference</Label>
          <Input id="pc-ref" data-field="reference" maxLength={120} placeholder="e.g. FT24123ABC or MP241211.1234.A56789" value={reference}
            onChange={(e) => { setReference(e.target.value); clear('reference'); }} disabled={blocked} {...invalid('reference')} />
          {errors.reference ? err('reference') : <p className="text-xs text-misa-muted">The transaction or reference number on your bank or mobile-money confirmation (not your member number).</p>}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <h4 id="pc-proof-heading" className="text-sm font-medium leading-none text-misa-ink">Proof of payment</h4>
          <p id="pc-proof-hint" className="text-sm text-misa-muted">A screenshot, photo or PDF showing the amount, the date and the reference: your bank app confirmation, a deposit slip, or the mobile-money message. {UPLOAD_HINT}.</p>
          <div data-field="file" tabIndex={-1} className="rounded-lg outline-none">
            <FileDropZone file={file} removable disabled={blocked} labelledBy="pc-proof-heading" describedBy="pc-proof-hint" error={errors.file}
              onFile={(f) => {
                if (!f) { setFile(null); return; }
                const problem = checkUpload(f);
                if (problem) { setFile(null); setErrors((p) => ({ ...p, file: problem })); return; }
                setFile(f); clear('file');
              }} />
          </div>
          {err('file')}
        </div>

        {formError && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger sm:col-span-2">{formError}</p>}

        <div className="sm:col-span-2">
          <Button type="submit" size="lg" className={cn('w-full bg-misa-navy text-white hover:bg-misa-blue')} disabled={blocked || submitting}>
            <Send className="mr-2 h-4 w-4" aria-hidden="true" />
            {submitting ? 'Submitting…' : 'Submit payment for verification'}
          </Button>
          <p className="mt-2 text-center text-xs text-misa-muted">Nothing is activated yet: finance checks your payment first, then your membership {due.membershipState === 'new' ? 'starts' : 'is extended'} and you get an e-mail.</p>
        </div>
      </form>
    </section>
  );
};
