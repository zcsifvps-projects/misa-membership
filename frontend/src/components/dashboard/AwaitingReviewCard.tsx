import { useQuery } from '@tanstack/react-query';
import { memberService } from '@/services/memberService';
import { PersonAvatar, membershipMeta } from '@/components/members/MemberParts';
import {
  OverviewEmpty, OverviewError, OverviewRowLink, OverviewRows, OverviewRowsSkeleton, OverviewSectionCard, ViewAllLink, shortDate,
} from './OverviewParts';
import { OVERVIEW_QUERY_OPTIONS, overviewKeys } from './overviewQueries';

/** The review queue: the same statuses the Pending Approvals KPI counts, in the same order as Members → Approvals. */
export const AWAITING_REVIEW_STATUSES = 'submitted,under_review';
export const REVIEW_QUEUE_PREVIEW = 3;

/**
 * Overview "Review Queue": the three OLDEST applications still waiting (first come, first served).
 * Only these three rows are fetched. When one is approved or rejected the next oldest takes its place on the
 * next refresh; the full queue stays on Members → Approvals and the Pending Approvals count is unaffected.
 */
export const ReviewQueueCard = () => {
  const query = useQuery({
    queryKey: overviewKeys.reviewQueue,
    queryFn: () => memberService.getRegistrationApplicationsPage({
      status: AWAITING_REVIEW_STATUSES, sort: 'oldest', page: 1, pageSize: REVIEW_QUEUE_PREVIEW,
    }),
    ...OVERVIEW_QUERY_OPTIONS,
  });
  const items = query.data?.items ?? [];
  const more = Math.max(0, (query.data?.total ?? 0) - items.length);

  return (
    <OverviewSectionCard title="Review Queue" action={<ViewAllLink to="/dashboard?tab=approvals" />}>
      <div aria-live="polite">
        {query.isPending ? (
          <OverviewRowsSkeleton rows={REVIEW_QUEUE_PREVIEW} label="Loading applications" />
        ) : query.isError && !query.data ? (
          <OverviewError onRetry={() => query.refetch()}>Applications could not be loaded.</OverviewError>
        ) : items.length === 0 ? (
          <OverviewEmpty>No applications awaiting review.</OverviewEmpty>
        ) : (
          <OverviewRows label="Applications awaiting review, oldest first">
            {items.map((app, idx) => {
              const meta = membershipMeta(app);
              const date = shortDate(app.submittedAt);
              const name = `${app.firstName} ${app.lastName}`.trim();
              return (
                <li key={app.id} className="rise-in" style={{ animationDelay: `${Math.min(idx, 5) * 40}ms` }}>
                  <OverviewRowLink to={`/dashboard?tab=approvals&application=${encodeURIComponent(app.id)}`}>
                    <PersonAvatar firstName={app.firstName} lastName={app.lastName} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold leading-5 text-misa-ink">{name}</p>
                      {meta && <p className="truncate text-sm text-misa-muted">{meta}</p>}
                      {date && <p className="mt-0.5 text-xs text-misa-muted">Submitted {date}</p>}
                    </div>
                  </OverviewRowLink>
                </li>
              );
            })}
          </OverviewRows>
        )}
        {more > 0 && (
          <p className="border-t border-misa-line pt-3 text-xs text-misa-muted">
            {more.toLocaleString()} more waiting · oldest shown first
          </p>
        )}
      </div>
    </OverviewSectionCard>
  );
};

/** @deprecated Old name, kept so existing imports keep working. */
export const AwaitingReviewCard = ReviewQueueCard;
