import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { memberService } from '@/services/memberService';
import type { Payment, PaymentAccountPublic, PaymentDue, PaymentsModeInfo } from '@/types';
import { PaymentMethods, PaymentReference } from '@/components/payments/PaymentMethods';
import { MembershipStatusCard } from './MembershipStatusCard';
import { PaymentStatusCard } from './PaymentStatusCard';
import { PaymentConfirmationForm } from './PaymentConfirmationForm';

const Step = ({ n, title, text, children }: { n: number; title: string; text: string; children: ReactNode }) => (
  <section aria-labelledby={`pay-step-${n}`} className="rounded-xl border border-misa-line bg-white p-5 sm:p-6">
    <div className="flex items-start gap-3">
      <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-misa-navy text-sm font-semibold text-white">{n}</span>
      <div className="min-w-0">
        <h3 id={`pay-step-${n}`} className="text-base font-semibold text-misa-ink sm:text-lg">{title}</h3>
        <p className="text-sm text-misa-muted">{text}</p>
      </div>
    </div>
    <div className="mt-5">{children}</div>
  </section>
);

interface Props {
  payments: Payment[];
  mode: PaymentsModeInfo | null;
  planName?: string;
  /** Reload payments, the member's record and stats after a submission. */
  onChanged: () => Promise<void> | void;
  onOpenCertificate?: () => void;
}

/**
 * The member's Subscription page, top part: where the membership stands, the latest payment's status, and, when a
 * payment is needed, (1) every payment method MISA set up with the member's reference and (2) the confirmation form.
 * All of it comes from the server: membership state, fee, dates, reference and the payment accounts.
 */
export const MemberPaymentFlow = ({ payments, mode, planName, onChanged, onOpenCertificate }: Props) => {
  const [due, setDue] = useState<PaymentDue | null>(null);
  const [accounts, setAccounts] = useState<PaymentAccountPublic[]>([]);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const [d, a] = await Promise.all([memberService.getPaymentDue(), memberService.getPaymentAccounts().catch(() => [] as PaymentAccountPublic[])]);
      setDue(d); setAccounts(a); setError(false);
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-misa-danger/25 bg-misa-danger-tint px-4 py-3 text-sm text-misa-danger">
        Your membership details could not be loaded.
        <Button size="sm" variant="outline" className="bg-white" onClick={load}>Try again</Button>
      </p>
    );
  }
  if (!due) return <div aria-busy="true" className="h-40 animate-pulse rounded-xl border border-misa-line bg-white" />;

  const state = due.membershipState ?? 'new';
  const approved = due.applicationApproved ?? due.canReport;
  if (state === 'new' && !approved) return null; // the application alerts above explain what happens first

  const statusPayment = payments.find((p) => p.id === due.paymentStateId);
  const pending = due.paymentState === 'pending';
  const heldAfterPayment = due.paymentState === 'approved' && state === 'new';
  const needsPayment = state !== 'active' && !pending && !heldAfterPayment && due.canReport;
  const manual = !!mode?.rules.memberReportAllowed;
  const rejected = due.paymentState === 'rejected';

  const afterSubmit = async () => { await Promise.all([onChanged(), load()]); requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' })); };

  return (
    <div className="space-y-4">
      <MembershipStatusCard due={due} planName={planName} />
      <PaymentStatusCard due={due} payment={statusPayment} onOpenCertificate={onOpenCertificate} />

      {needsPayment && manual && (
        <>
          <Step n={1} title="Make your payment" text="Pay with any of the methods below. All the details you need are shown here.">
            <div className="space-y-4">
              <PaymentMethods accounts={accounts} notes={mode?.instructions} />
              {due.paymentReference && <PaymentReference reference={due.paymentReference} />}
            </div>
          </Step>
          <PaymentConfirmationForm
            key={statusPayment?.id || 'new'}
            due={due}
            accounts={accounts}
            retry={rejected ? statusPayment : undefined}
            step={2}
            title={rejected ? 'Submit corrected payment details' : 'Confirm your payment'}
            onSubmitted={afterSubmit}
          />
        </>
      )}
    </div>
  );
};
