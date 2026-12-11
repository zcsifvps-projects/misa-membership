import type { ReactNode } from 'react';
import { AlertCircle, Award, CheckCircle2, Clock3 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { Payment, PaymentDue } from '@/types';
import { longDate, shortDate, zmw } from './format';

const Item = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-misa-muted">{label}</dt>
    <dd className="break-words text-sm font-medium text-misa-ink [overflow-wrap:anywhere]">{children}</dd>
  </div>
);

/** "Bank transfer · Zanaco", or just "Airtel Money" (the network already says it is mobile money). */
export const methodText = (p: Pick<Payment, 'paymentMethod' | 'methodDetail'>) => {
  const method = p.paymentMethod === 'MobileMoney' ? 'Mobile money' : p.paymentMethod;
  if (p.methodDetail && /^mobile money$/i.test(method || '')) return p.methodDetail;
  return [method, p.methodDetail].filter(Boolean).join(' · ');
};

/** What the member sent: shown while it waits, and with the decision afterwards. */
const Summary = ({ p }: { p: Payment }) => (
  <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 rounded-lg bg-misa-page px-4 py-3 sm:grid-cols-3 lg:grid-cols-5">
    <Item label="Amount">{zmw(p.amount)}</Item>
    <Item label="Date paid">{shortDate(p.receivedAt || p.createdAt)}</Item>
    <Item label="Method">{methodText(p) || '—'}</Item>
    <Item label="Transaction reference">{p.reference || p.transactionId || '—'}</Item>
    <Item label={p.receiptNumber ? 'Receipt' : 'Submitted'}>{p.receiptNumber || shortDate(p.reportedAt || p.createdAt)}</Item>
  </dl>
);

/**
 * Payment status, kept apart from membership status:
 * pending (waiting for finance), approved (verified recently) or rejected (with finance's reason).
 */
export const PaymentStatusCard = ({ due, payment, onOpenCertificate }: { due: PaymentDue; payment: Payment | undefined; onOpenCertificate?: () => void }) => {
  const state = due.paymentState;
  if (!payment || !state || state === 'not_submitted') return null;

  if (state === 'pending') {
    return (
      <section role="status" className="rounded-xl border border-misa-pending/35 bg-white p-5 sm:p-6">
        <Head icon={<Clock3 className="h-5 w-5 text-misa-pending" aria-hidden="true" />} tag="Pending verification" tagCls="bg-misa-pending-tint text-misa-pending-text" title="Payment submitted successfully" />
        <p className="mt-1 text-sm text-misa-muted">Your payment details and proof of payment have been sent. MISA’s finance team will check them against MISA’s records and you will get an e-mail when it is verified. You do not need to send it again.</p>
        <Summary p={payment} />
      </section>
    );
  }

  if (state === 'approved') {
    const held = due.membershipState === 'new';
    return (
      <section role="status" className="rounded-xl border border-misa-success/30 bg-white p-5 sm:p-6">
        <Head icon={<CheckCircle2 className="h-5 w-5 text-misa-success" aria-hidden="true" />} tag="Verified" tagCls="bg-misa-success-tint text-misa-success" title="Payment verified" />
        <p className="mt-1 text-sm text-misa-muted">
          {held
            ? 'Your payment has been verified. Your membership starts as soon as your application is approved.'
            : `Your payment has been verified. Your membership is active until ${longDate(due.membershipEndDate)}.`}
          {payment.receiptNumber ? ` Your receipt number is ${payment.receiptNumber}.` : ''}
        </p>
        <Summary p={payment} />
        {!held && onOpenCertificate && (
          <Button type="button" variant="outline" className="mt-4" onClick={onOpenCertificate}>
            <Award className="mr-2 h-4 w-4" aria-hidden="true" /> View my certificate
          </Button>
        )}
      </section>
    );
  }

  return (
    <section role="alert" className="rounded-xl border border-misa-danger/35 bg-white p-5 sm:p-6">
      <Head icon={<AlertCircle className="h-5 w-5 text-misa-danger" aria-hidden="true" />} tag="Not verified" tagCls="bg-misa-danger-tint text-misa-danger" title="Payment needs attention" />
      <p className="mt-1 text-sm text-misa-muted">Finance could not verify this payment. Check their reason, then submit the corrected details below. Your earlier submission stays in your payment history.</p>
      {payment.rejectedReason && (
        <p className="mt-3 rounded-lg border border-misa-danger/20 bg-misa-danger-tint/60 px-3 py-2 text-sm text-misa-ink">
          <span className="font-semibold">Reason from finance: </span>{payment.rejectedReason}
        </p>
      )}
      <Summary p={payment} />
    </section>
  );
};

const Head = ({ icon, tag, tagCls, title }: { icon: ReactNode; tag: string; tagCls: string; title: string }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
    {icon}
    <h3 className="text-base font-semibold text-misa-ink sm:text-lg">{title}</h3>
    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', tagCls)}>{tag}</span>
  </div>
);
