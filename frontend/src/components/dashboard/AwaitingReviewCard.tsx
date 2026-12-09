import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { memberService } from '@/services/memberService';
import { RegistrationApplication } from '@/types';
import { PersonAvatar } from '@/components/members/MemberParts';

/** The review queue: the same statuses the Pending Approvals KPI counts, in the same order as Members → Approvals. */
export const AWAITING_REVIEW_STATUSES = 'submitted,under_review';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; items: RegistrationApplication[] };

const formatDate = (value?: string) => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

export const AwaitingReviewCard = () => {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const load = useCallback(() => {
    setState({ kind: 'loading' });
    // Same endpoint (admin-only, newest submission first) the Approvals page reads, so order and access match.
    memberService.getRegistrationApplications(AWAITING_REVIEW_STATUSES)
      .then((apps) => setState({ kind: 'ready', items: (apps || []).slice(0, 3) }))
      .catch(() => setState({ kind: 'error' }));
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <Card className="flex h-full min-w-0 flex-col border-misa-line bg-white">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-semibold text-misa-ink">Applications Awaiting Review</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-between gap-4">
        <div aria-live="polite">
          {state.kind === 'loading' && (
            <div className="space-y-4" role="status" aria-label="Loading applications">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="space-y-2"><Skeleton className="h-3.5 w-36" /><Skeleton className="h-3 w-24" /></div>
                </div>
              ))}
            </div>
          )}
          {state.kind === 'error' && (
            <div role="alert" className="rounded-md border border-misa-danger/20 bg-misa-danger-tint px-3 py-2.5 text-sm text-misa-danger">
              <p>Applications could not be loaded.</p>
              <Button variant="outline" size="sm" className="mt-2 bg-white" onClick={load}>Try again</Button>
            </div>
          )}
          {state.kind === 'ready' && state.items.length === 0 && (
            <p className="py-4 text-center text-sm text-misa-muted">No applications awaiting review.</p>
          )}
          {state.kind === 'ready' && state.items.length > 0 && (
            <ul className="space-y-4">
              {state.items.map((app, idx) => {
                const date = formatDate(app.submittedAt);
                return (
                  <li key={app.id} className="rise-in flex min-w-0 items-start gap-3" style={{ animationDelay: `${Math.min(idx, 5) * 40}ms` }}>
                    <PersonAvatar firstName={app.firstName} lastName={app.lastName} className="mt-0.5" />
                    <div className="min-w-0">
                      <p className="break-words font-semibold leading-5 text-misa-ink [overflow-wrap:anywhere]">{app.firstName} {app.lastName}</p>
                      {date && <p className="text-sm text-misa-muted">Submitted {date}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Link
          to="/dashboard?tab=approvals"
          className="inline-flex w-fit items-center rounded-md py-1 text-sm font-medium text-misa-blue underline-offset-4 transition-transform duration-150 ease-out-strong hover:underline active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue focus-visible:ring-offset-2"
        >
          View approvals &rarr;
        </Link>
      </CardContent>
    </Card>
  );
};
