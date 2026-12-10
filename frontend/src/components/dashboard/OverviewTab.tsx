import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Users, UserCheck, Coins, Clock, Award, Megaphone } from 'lucide-react';
import { memberService } from '@/services/memberService';
import { User, MemberStats, Announcement } from '@/types';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { DashboardGreeting } from './DashboardGreeting';
import { KpiCard } from './KpiCard';
import { ReviewQueueCard } from './AwaitingReviewCard';
import { RecentActivityCard } from './RecentActivityCard';
import { ViewAllLink, shortDate } from './OverviewParts';
import { useOverviewFocusRefresh } from './overviewQueries';
import { MemberStatus, membershipMeta } from '@/components/members/MemberParts';

interface OverviewTabProps {
  user: User;
  isAdmin: boolean;
  canAccessMemberFeatures: boolean;
  stats: MemberStats;
  statsReady?: boolean;
  announcements: Announcement[];
  setActiveTab: (tab: string) => void;
}

type NoticeTone = 'info' | 'pending' | 'success' | 'danger';
const noticeTones: Record<NoticeTone, { box: string; title: string; body: string }> = {
  info: { box: 'border-misa-blue/20 bg-misa-info-tint/60', title: 'text-misa-navy', body: 'text-misa-ink' },
  pending: { box: 'border-misa-pending/30 bg-misa-pending-tint', title: 'text-misa-pending-text', body: 'text-misa-pending-text' },
  success: { box: 'border-misa-success/25 bg-misa-success-tint', title: 'text-misa-success', body: 'text-misa-ink' },
  danger: { box: 'border-misa-danger/25 bg-misa-danger-tint', title: 'text-misa-danger', body: 'text-misa-ink' },
};

/** Member notice: colour carries the tone, the text always says what it means. */
const Notice = ({ tone, title, children, action }: { tone: NoticeTone; title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4', noticeTones[tone].box)}>
    <div className="min-w-0">
      <p className={cn('font-semibold', noticeTones[tone].title)}>{title}</p>
      {children && <div className={cn('mt-1 text-sm', noticeTones[tone].body)}>{children}</div>}
    </div>
    {action}
  </div>
);

const sectionTitle = 'text-base font-semibold text-misa-ink';
const gridGap = 'gap-4 sm:gap-6';

export const OverviewTab = ({
  user,
  isAdmin,
  canAccessMemberFeatures,
  stats,
  statsReady = true,
  announcements,
  setActiveTab,
}: OverviewTabProps) => {
  const isDraftMember = !user.registrationStatus || user.registrationStatus === 'draft';
  const isPendingReviewMember = user.registrationStatus === 'submitted' || user.registrationStatus === 'under_review';
  const isInfoRequestedMember = user.registrationStatus === 'requires_info';
  const isRejectedMember = user.registrationStatus === 'rejected';
  const [rejectionReason, setRejectionReason] = useState<string | null>(null);
  const isApprovedMember = user.registrationStatus === 'approved';
  const isActiveMember = user.membershipStatus === 'active';
  const isExpiredMember = user.membershipStatus === 'expired';
  useOverviewFocusRefresh(isAdmin);
  const [subEndDate, setSubEndDate] = useState<string | null>(null);
  const [infoRequestNotes, setInfoRequestNotes] = useState<string | null>(null);
  useEffect(() => {
    if (!isAdmin) {
      memberService.getCurrentSubscription(user.id)
        .then((sub) => setSubEndDate(sub?.endDate ? String(sub.endDate) : null))
        .catch(() => setSubEndDate(null));
    }
  }, [isAdmin, user.id]);
  useEffect(() => {
    if (!isAdmin && isInfoRequestedMember) {
      memberService.getMyApplication()
        .then((app) => setInfoRequestNotes(app?.notes || null))
        .catch(() => setInfoRequestNotes(null));
    }
  }, [isAdmin, isInfoRequestedMember]);
  useEffect(() => {
    if (!isAdmin && isRejectedMember) {
      memberService.getMyApplication()
        .then((app) => setRejectionReason(app?.rejectionReason || null))
        .catch(() => setRejectionReason(null));
    }
  }, [isAdmin, isRejectedMember]);
  const daysUntilExpiry = subEndDate
    ? Math.ceil((new Date(subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  // Three newest announcements, newest first. Clicking one opens it in full.
  const latestAnnouncements = useMemo(
    () => [...announcements].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 3),
    [announcements],
  );
  const [openAnnouncement, setOpenAnnouncement] = useState<Announcement | null>(null);

  const announcementsCard = (
    <Card className="min-w-0 overflow-hidden border-misa-line bg-white">
      <CardHeader className="rounded-t-lg bg-misa-navy px-5 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Megaphone aria-hidden="true" className="h-5 w-5 shrink-0 text-white" />
            <CardTitle className="text-base font-semibold text-white">Latest Announcements</CardTitle>
          </div>
          {announcements.length > 0 && (
            <ViewAllLink onDark to={`/dashboard?tab=${isAdmin ? 'announcements' : 'notifications'}`} />
          )}
        </div>
      </CardHeader>
      <CardContent className="bg-white px-5 py-3">
        {latestAnnouncements.length === 0 ? (
          <p className="py-4 text-center text-sm text-misa-muted">No recent announcements.</p>
        ) : (
          <ul className="divide-y divide-misa-line">
            {latestAnnouncements.map((announcement) => (
              <li key={announcement.id}>
                <button
                  type="button"
                  onClick={() => setOpenAnnouncement(announcement)}
                  className="-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-3 text-left transition-colors duration-150 ease-out-strong [@media(hover:hover)_and_(pointer:fine)]:hover:bg-misa-page active:bg-misa-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-misa-blue"
                >
                  <span className="mb-1 flex items-start justify-between gap-3">
                    <span className="min-w-0 break-words font-semibold text-misa-ink">{announcement.title}</span>
                    <time dateTime={announcement.createdAt} className="shrink-0 text-xs text-misa-muted">{shortDate(announcement.createdAt)}</time>
                  </span>
                  <span className="line-clamp-2 break-words text-sm leading-relaxed text-misa-muted">{announcement.content}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <Dialog open={!!openAnnouncement} onOpenChange={(o) => { if (!o) setOpenAnnouncement(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="break-words pr-6">{openAnnouncement?.title}</DialogTitle>
            <DialogDescription>{openAnnouncement ? `Published ${shortDate(openAnnouncement.createdAt)}` : ''}</DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-misa-ink">
            {openAnnouncement?.content}
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <DashboardGreeting firstName={user.firstName} />

      {isAdmin ? (
        <>
          {/* Auto-fit keeps two across on a phone when the content fits and drops to one column on very narrow screens or large text sizes. */}
          <div className={cn('grid grid-cols-[repeat(auto-fit,minmax(min(100%,9.5rem),1fr))] lg:grid-cols-4', gridGap)}>
            <KpiCard
              to="/dashboard?tab=members&status=all"
              title="Total Members"
              icon={Users}
              iconClassName="text-misa-blue"
              value={statsReady ? stats.totalMembers : <Skeleton className="h-8 w-16" />}
              description={`+${stats.newMembersThisMonth} this month`}
            />
            <KpiCard
              to="/dashboard?tab=members&status=active"
              title="Active Members"
              icon={UserCheck}
              iconClassName="text-misa-success"
              value={statsReady ? stats.activeMembers : <Skeleton className="h-8 w-16" />}
              description={`${stats.totalMembers > 0 ? Math.round((stats.activeMembers / stats.totalMembers) * 100) : 0}% active`}
            />
            <KpiCard
              to="/dashboard?tab=payments"
              title="Monthly Revenue"
              icon={Coins}
              iconClassName="text-misa-blue"
              value={statsReady ? `ZMW ${stats.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : <Skeleton className="h-8 w-32" />}
              description="This month · view all payments"
              descriptionClassName="font-medium text-misa-blue"
            />
            <KpiCard
              to="/dashboard?tab=approvals"
              title="Pending Approvals"
              icon={Clock}
              iconClassName="text-misa-pending"
              value={statsReady ? stats.pendingApprovals : <Skeleton className="h-8 w-16" />}
              description="Requires review"
            />
          </div>

          {/* Two equal columns on desktop (same height, top-aligned rows); stacked on phones and tablets. */}
          <div className={cn('grid grid-cols-1 items-stretch lg:grid-cols-2', gridGap)}>
            <RecentActivityCard />
            <ReviewQueueCard />
          </div>

          {announcementsCard}
        </>
      ) : (
        <>
          {isDraftMember && (
            <Notice
              tone="info"
              title="Welcome to MISA Zambia!"
              action={<Button onClick={() => setActiveTab('kyc')} className="shrink-0">Complete your membership application &rarr;</Button>}
            >Complete your membership application to get started.</Notice>
          )}
          {isPendingReviewMember && (
            <Notice tone="pending" title="Application Submitted">
              Your application is under review. You&apos;ll see the decision here when it&apos;s made. Applications are typically reviewed within 5 working days.
            </Notice>
          )}
          {isInfoRequestedMember && (
            <Notice
              tone="pending"
              title="More information requested"
              action={<Button onClick={() => setActiveTab('kyc')} className="shrink-0">Update my application &rarr;</Button>}
            >
              <p>MISA has reviewed your application and needs more information before proceeding{infoRequestNotes ? ':' : '.'}</p>
              {infoRequestNotes && (
                <p className="mt-2 border-l-2 border-misa-pending pl-3 italic">&ldquo;{infoRequestNotes}&rdquo;</p>
              )}
            </Notice>
          )}
          {isRejectedMember && (
            <Notice tone="danger" title="Application not approved">
              <p>After review, your membership application was not approved at this time.</p>
              {rejectionReason && (
                <p className="mt-2 border-l-2 border-misa-danger pl-3">{rejectionReason}</p>
              )}
              <p className="mt-2">If you believe this was a mistake or would like to apply again, please contact the MISA Zambia Secretariat.</p>
            </Notice>
          )}
          {isApprovedMember && !isActiveMember && (
            <Notice
              tone="success"
              title="Application Approved!"
              action={<Button onClick={() => setActiveTab('subscription')} className="shrink-0">Activate Membership &rarr;</Button>}
            >Activate your membership to receive your certificate and member benefits.</Notice>
          )}
          {isActiveMember && (
            <Notice
              tone="info"
              title={`Active Member${user.memberNumber ? ` — ${user.memberNumber}` : ''}`}
              action={<Button onClick={() => setActiveTab('certificate')} variant="outline" className="shrink-0 bg-white">View Certificate &rarr;</Button>}
            >Your membership is active.</Notice>
          )}
          {isActiveMember && daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 30 && (
            <Notice
              tone="pending"
              title="Renewal due soon"
              action={<Button onClick={() => setActiveTab('subscription')} className="shrink-0">Renew Now &rarr;</Button>}
            >Your membership expires in {daysUntilExpiry} day{daysUntilExpiry === 1 ? '' : 's'} (on {new Date(subEndDate!).toLocaleDateString()}). Renew now to stay active.</Notice>
          )}
          {isExpiredMember && (
            <Notice
              tone="danger"
              title="Membership Expired"
              action={<Button onClick={() => setActiveTab('subscription')} className="shrink-0">Renew Now &rarr;</Button>}
            >Renew your membership to restore access to your certificate and benefits.</Notice>
          )}

          <div className={cn('grid grid-cols-1 md:grid-cols-2', gridGap)}>
            <Card className="min-w-0 border-misa-line bg-white">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                <CardTitle className={sectionTitle}>My Membership</CardTitle>
                <Users aria-hidden="true" className="h-5 w-5 text-misa-blue" />
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-misa-muted">
                  <MemberStatus member={user} />
                  {membershipMeta(user) && <><span aria-hidden="true">·</span><span>{membershipMeta(user)}</span></>}
                </div>
                <div className="mt-3 border-t border-misa-line pt-3">
                  <p className="text-xs text-misa-muted">Member ID</p>
                  <p className="break-all font-mono text-sm font-semibold text-misa-ink">{user.memberNumber || 'Pending activation'}</p>
                  {user.memberNumber && <p className="mt-0.5 text-xs text-misa-muted">Use as your payment reference</p>}
                </div>
                <p className="mt-2 text-xs text-misa-muted">This section only shows your account details.</p>
              </CardContent>
            </Card>
            <Card className="min-w-0 border-misa-line bg-white">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                <CardTitle className={sectionTitle}>Quick Actions</CardTitle>
                <Award aria-hidden="true" className="h-5 w-5 text-misa-blue" />
              </CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" className="w-full" onClick={() => setActiveTab('subscription')}>Manage Subscription</Button>
                <Button variant="outline" className="w-full" onClick={() => setActiveTab('profile')}>Update Profile</Button>
                {!canAccessMemberFeatures && (
                  <p className="rounded-md border border-misa-pending/30 bg-misa-pending-tint px-2 py-1 text-xs text-misa-pending-text">
                    Subscription expired. Renew to re-enable premium features and certificate access.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {announcementsCard}
        </>
      )}
    </div>
  );
};
