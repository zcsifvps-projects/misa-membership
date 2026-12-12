import type { ReactNode } from 'react';
import { AlertTriangle, CalendarClock, CheckCircle2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { MembershipState, PaymentDue } from '@/types';
import { longDate, shortDate, zmw } from './format';

const TONE = {
  info: { badge: 'bg-misa-info-tint text-misa-navy', icon: 'text-misa-blue', border: 'border-misa-blue/25' },
  pending: { badge: 'bg-misa-pending-tint text-misa-pending-text', icon: 'text-misa-pending', border: 'border-misa-pending/35' },
  danger: { badge: 'bg-misa-danger-tint text-misa-danger', icon: 'text-misa-danger', border: 'border-misa-danger/35' },
  success: { badge: 'bg-misa-success-tint text-misa-success', icon: 'text-misa-success', border: 'border-misa-line' },
} as const;

const Fact = ({ label, children, strong = false }: { label: string; children: ReactNode; strong?: boolean }) => (
  <div className={cn('min-w-0', strong && 'col-span-2 lg:col-span-1')}>
    <dt className="text-[11px] font-semibold uppercase tracking-wider text-misa-muted">{label}</dt>
    <dd className={cn('mt-0.5 break-words text-misa-ink', strong ? 'text-2xl font-semibold tabular-nums tracking-tight' : 'text-sm font-medium')}>{children}</dd>
  </div>
);

/**
 * Membership overview at the top of the Subscription page. The wording follows the member's situation (decided by the
 * server): first payment, renewal due, expired or active. Fee and dates come from the server too.
 */
export const MembershipStatusCard = ({ due, planName }: { due: PaymentDue; planName?: string }) => {
  const state: MembershipState = due.membershipState ?? (due.kind === 'renewal' ? (due.membershipExpired ? 'expired' : due.renewalOpen ? 'renewal_due' : 'active') : 'new');
  const pending = due.paymentState === 'pending';
  const assoc = due.isAssociate ? ' (associate rate)' : '';

  const view = (() => {
    switch (state) {
      case 'new': return {
        tone: TONE.info, icon: Sparkles, badge: 'New member',
        title: pending ? 'Your membership payment is being checked' : 'Complete your membership payment',
        text: pending
          ? 'Thank you. Your membership starts as soon as MISA’s finance team verifies your payment.'
          : 'Welcome to MISA Zambia. Your application has been approved and is awaiting payment. Your membership becomes active once your payment is verified.',
        facts: <>
          <Fact label={`Membership fee${assoc}`} strong>{zmw(due.amountDue)}</Fact>
          {planName && <Fact label="Plan">{planName}</Fact>}
          <Fact label="Membership period">1 year from the day you pay</Fact>
          {!pending && <Fact label="If you pay today, runs until">{longDate(due.proposedEndDate)}</Fact>}
        </>,
      };
      case 'renewal_due': return {
        tone: TONE.pending, icon: CalendarClock, badge: 'Renewal due',
        title: pending ? 'Your renewal payment is being checked' : 'Renew your membership',
        text: pending
          ? 'Your membership stays active while finance checks your renewal payment. Once it is verified, the year is added on.'
          : `Your membership ends in ${due.daysLeft ?? 0} day${due.daysLeft === 1 ? '' : 's'}. Pay your renewal now to continue without a break: the new year is added to your current end date.`,
        facts: <>
          <Fact label={`Renewal fee${assoc}`} strong>{zmw(due.amountDue)}</Fact>
          <Fact label="Current membership"><span className="text-misa-success">Active</span></Fact>
          <Fact label="Expires">{longDate(due.membershipEndDate)}</Fact>
          <Fact label="New expiry date">{longDate(due.proposedEndDate)}</Fact>
        </>,
      };
      case 'expired': return {
        tone: TONE.danger, icon: AlertTriangle, badge: 'Expired',
        title: pending ? 'Your renewal payment is being checked' : 'Your membership has expired',
        text: pending
          ? 'Your membership becomes active again as soon as finance verifies your payment.'
          : `Your MISA Zambia membership expired on ${longDate(due.membershipEndDate)}. Submit your renewal payment to reactivate it. Your member number stays the same; your certificate is not valid until then.`,
        facts: <>
          <Fact label={`Reactivation fee${assoc}`} strong>{zmw(due.amountDue)}</Fact>
          <Fact label="Membership status"><span className="text-misa-danger">Expired</span></Fact>
          <Fact label="Expired on">{longDate(due.membershipEndDate)}</Fact>
          {!pending && <Fact label="If you pay today, runs until">{longDate(due.proposedEndDate)}</Fact>}
        </>,
      };
      default: return {
        tone: TONE.success, icon: CheckCircle2, badge: 'Active',
        title: 'Your membership is active',
        text: `Nothing to pay right now. Renewal opens ${due.renewalWindowDays ?? 30} days before your membership ends, and we e-mail you a reminder.`,
        facts: <>
          {planName && <Fact label="Plan">{planName}</Fact>}
          {due.memberNumber && <Fact label="Member ID">{due.memberNumber}</Fact>}
          <Fact label="Expires">{longDate(due.membershipEndDate)}</Fact>
          <Fact label="Renewal opens">{shortDate(due.renewalOpensAt)}</Fact>
        </>,
      };
    }
  })();

  const Icon = view.icon;
  return (
    <section aria-labelledby="membership-overview-title" className={cn('rounded-xl border bg-white p-5 sm:p-6', view.tone.border)}>
      {(state !== 'new' || pending) && <div className="mb-3 flex flex-wrap items-center gap-2">
        {state !== 'new' && (
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', view.tone.badge)}>
            <Icon aria-hidden="true" className="h-3.5 w-3.5" /> {view.badge}
          </span>
        )}
        {pending && <span className="inline-flex items-center rounded-full bg-misa-pending-tint px-2.5 py-0.5 text-xs font-semibold text-misa-pending-text">Payment pending verification</span>}
        {due.memberNumber && state !== 'active' && <span className="text-xs text-misa-muted">Member ID <span className="font-medium text-misa-ink">{due.memberNumber}</span></span>}
      </div>}
      <h3 id="membership-overview-title" className="text-lg font-semibold tracking-tight text-misa-ink sm:text-xl">{view.title}</h3>
      <p className="mt-1 max-w-3xl text-sm text-misa-muted">{view.text}</p>
      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-misa-line pt-4 lg:grid-cols-4">{view.facts}</dl>
    </section>
  );
};
