import { useQuery } from '@tanstack/react-query';
import { memberService } from '@/services/memberService';
import type { DashboardActivity } from '@/types';
import { MemberStatus, PersonAvatar, membershipMeta } from '@/components/members/MemberParts';
import { cn } from '@/lib/utils';
import {
  OverviewEmpty, OverviewError, OverviewRowLink, OverviewRows, OverviewRowsSkeleton, OverviewSectionCard, ViewAllLink, shortDate,
} from './OverviewParts';
import { OVERVIEW_QUERY_OPTIONS, overviewKeys } from './overviewQueries';

export const RECENT_ACTIVITY_PREVIEW = 4;

const money = (amount: number, currency = 'ZMW') =>
  `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const kindLabel = (k?: string | null) => (k === 'registration' ? 'Registration' : k === 'renewal' ? 'Renewal' : '');

const EventTag = ({ tone, children }: { tone: 'approved' | 'payment'; children: string }) => (
  <span className={cn(
    'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium leading-4',
    tone === 'approved' ? 'bg-misa-info-tint text-misa-blue' : 'bg-misa-success-tint text-misa-success',
  )}>{children}</span>
);

const Sep = () => <span aria-hidden="true">·</span>;

const ActivityRow = ({ item }: { item: DashboardActivity }) => {
  const m = item.member;
  const name = m ? `${m.firstName} ${m.lastName}`.trim() : 'Unknown member';
  const date = shortDate(item.at);
  const head = (
    <div className="flex min-w-0 items-baseline justify-between gap-3">
      <p className="truncate font-semibold leading-5 text-misa-ink">{name}</p>
      {date && <time dateTime={item.at} className="shrink-0 text-xs text-misa-muted">{date}</time>}
    </div>
  );

  if (item.type === 'payment_confirmed' && item.payment) {
    const p = item.payment;
    const kind = kindLabel(p.kind);
    // No single-payment screen exists, so the row opens Payments searched for this receipt (or the member).
    const search = p.receiptNumber || m?.memberNumber || m?.email || '';
    return (
      <OverviewRowLink
        to={`/dashboard?tab=payments${search ? `&q=${encodeURIComponent(search)}` : ''}`}
      >
        <PersonAvatar firstName={m?.firstName} lastName={m?.lastName} src={m?.avatar} />
        <div className="min-w-0 flex-1">
          {head}
          <p className="truncate text-sm tabular-nums text-misa-ink">Payment received · {money(p.amount, p.currency)}</p>
          <div className="mt-1 flex min-w-0 flex-nowrap items-center gap-x-2 overflow-hidden whitespace-nowrap text-xs text-misa-muted">
            <span className="shrink-0"><EventTag tone="payment">Payment</EventTag></span>
            {kind && <><Sep /><span className="shrink-0">{kind}</span></>}
            {p.receiptNumber && <><Sep /><span className="min-w-0 truncate font-mono">{p.receiptNumber}</span></>}
          </div>
        </div>
      </OverviewRowLink>
    );
  }

  const meta = m ? membershipMeta(m) : '';
  return (
    <OverviewRowLink
      to={m ? `/dashboard?tab=members&member=${encodeURIComponent(m.id)}` : '/dashboard?tab=members&status=all'}
    >
      <PersonAvatar firstName={m?.firstName} lastName={m?.lastName} src={m?.avatar} />
      <div className="min-w-0 flex-1">
        {head}
        {m?.email && <p className="truncate text-sm text-misa-muted">{m.email}</p>}
        {/* One line, never wraps: the type and tier shorten with an ellipsis on narrow screens. */}
        <div className="mt-1 flex min-w-0 flex-nowrap items-center gap-x-2 overflow-hidden whitespace-nowrap text-xs text-misa-muted">
          <span className="shrink-0"><EventTag tone="approved">Approved</EventTag></span>
          {m?.membershipStatus && <><Sep /><span className="shrink-0"><MemberStatus member={m} /></span></>}
          {meta && <><Sep /><span className="min-w-0 truncate">{meta}</span></>}
        </div>
      </div>
    </OverviewRowLink>
  );
};

/**
 * Overview "Recent Activity": the four newest events, membership approvals and confirmed payments together,
 * newest first. A new event appears at the top and the oldest of the four drops off; every record stays in the
 * Member Directory, Payments and the audit log. Pending and rejected applications never appear here.
 */
export const RecentActivityCard = () => {
  const query = useQuery({
    queryKey: overviewKeys.activity,
    queryFn: () => memberService.getDashboardActivity(RECENT_ACTIVITY_PREVIEW),
    ...OVERVIEW_QUERY_OPTIONS,
  });
  const items = (query.data ?? []).slice(0, RECENT_ACTIVITY_PREVIEW);

  return (
    <OverviewSectionCard title="Recent Activity" action={<ViewAllLink to="/dashboard?tab=audit" />}>
      <div aria-live="polite">
        {query.isPending ? (
          <OverviewRowsSkeleton rows={RECENT_ACTIVITY_PREVIEW} label="Loading recent activity" />
        ) : query.isError && !query.data ? (
          <OverviewError onRetry={() => query.refetch()}>Recent activity could not be loaded.</OverviewError>
        ) : items.length === 0 ? (
          <OverviewEmpty>No recent activity.</OverviewEmpty>
        ) : (
          <OverviewRows label="Recent approvals and payments, newest first">
            {items.map((item, idx) => (
              <li key={item.id} className="rise-in" style={{ animationDelay: `${Math.min(idx, 5) * 40}ms` }}>
                <ActivityRow item={item} />
              </li>
            ))}
          </OverviewRows>
        )}
      </div>
    </OverviewSectionCard>
  );
};
