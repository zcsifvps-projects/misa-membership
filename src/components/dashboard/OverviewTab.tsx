import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Users,
  Coins,
  Calendar,
  Phone,
  Building,
  MapPin,
  Award,
  Megaphone
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { User, MemberStats, MembershipStatus, MembershipTier, Announcement } from '@/types';

interface OverviewTabProps {
  user: User;
  isAdmin: boolean;
  canAccessMemberFeatures: boolean;
  stats: MemberStats;
  announcements: Announcement[];
  certificate: unknown;
  setActiveTab: (tab: string) => void;
  getStatusBadge: (status: MembershipStatus) => React.ReactNode;
  getTierBadge: (tier: MembershipTier) => React.ReactNode;
}
export const OverviewTab = ({
  user,
  isAdmin,
  canAccessMemberFeatures,
  stats,
  announcements,
  certificate,
  setActiveTab,
  getStatusBadge,
  getTierBadge
}: OverviewTabProps) => {
  const isDraftMember = !user.registrationStatus || user.registrationStatus === 'draft';
  const isPendingReviewMember = user.registrationStatus === 'submitted' || user.registrationStatus === 'under_review';
  const isInfoRequestedMember = user.registrationStatus === 'requires_info';
  const isApprovedMember = user.registrationStatus === 'approved';
  const isActiveMember = user.membershipStatus === 'active';
  const isExpiredMember = user.membershipStatus === 'expired';
  const [recentMembers, setRecentMembers] = useState<User[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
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
  const daysUntilExpiry = subEndDate
    ? Math.ceil((new Date(subEndDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  useEffect(() => {
    if (!isAdmin) {
      setLoadingMembers(false);
      return;
    }
    let mounted = true;
    const loadRecent = async () => {
      try {
        const all = await memberService.getMembers();
        if (!mounted) return;
        const sorted = [...all].sort((a, b) => {
          const aDate = a.createdAt ? new Date(a.createdAt).getTime() : 0;
          const bDate = b.createdAt ? new Date(b.createdAt).getTime() : 0;
          return bDate - aDate;
        });
        setRecentMembers(sorted.slice(0, 5));
      } catch {
        if (mounted) setRecentMembers([]);
      } finally {
        if (mounted) setLoadingMembers(false);
      }
    };
    loadRecent();
    return () => { mounted = false; };
  }, [isAdmin]);

  return (
    <div className="space-y-6 min-w-0">
      {isAdmin ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Total Members</CardTitle>
              <Users className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{stats.totalMembers}</div>
              <p className="text-xs text-blue-600">+{stats.newMembersThisMonth} this month</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-green-50 to-emerald-50 border-green-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Active Members</CardTitle>
              <Users className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{stats.activeMembers}</div>
              <p className="text-xs text-green-600">{stats.totalMembers > 0 ? Math.round((stats.activeMembers / stats.totalMembers) * 100) : 0}% active</p>
            </CardContent>
          </Card>

          <Card
            className={"bg-gradient-to-br from-purple-50 to-violet-50 border-purple-100 " + (isAdmin ? "cursor-pointer transition-shadow hover:shadow-md" : "")}
            onClick={isAdmin ? () => setActiveTab('payments') : undefined}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Monthly Revenue</CardTitle>
              <Coins className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">ZMW {stats.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <p className="text-xs text-purple-600">{isAdmin ? 'This month · view all payments' : 'This month'}</p>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-amber-50 to-orange-50 border-amber-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Pending Approvals</CardTitle>
              <Calendar className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">{stats.pendingApprovals}</div>
              <p className="text-xs text-amber-600">Requires review</p>
            </CardContent>
          </Card>
        </div>
      ) : (
        <>
        {isDraftMember && (
          <div className="md:col-span-2 rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold text-blue-900">Welcome to MISA Zambia!</p>
              <p className="text-sm text-blue-700">Complete your membership application to get started.</p>
            </div>
            <Button onClick={() => setActiveTab('kyc')} className="bg-blue-600 hover:bg-blue-700 text-white shrink-0">Complete your membership application &rarr;</Button>
          </div>
        )}
        {isPendingReviewMember && (
          <div className="md:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="font-semibold text-amber-900">Application Submitted</p>
            <p className="text-sm text-amber-800 mt-1">Your application is under review. You&apos;ll see the decision here when it&apos;s made. Applications are typically reviewed within 5 working days.</p>
          </div>
        )}
        {isInfoRequestedMember && (
          <div className="md:col-span-2 rounded-lg border border-amber-300 bg-amber-50 p-4">
            <p className="font-semibold text-amber-900">More information requested</p>
            <p className="text-sm text-amber-800 mt-1">MISA has reviewed your application and needs more information before proceeding{infoRequestNotes ? ':' : '.'}</p>
            {infoRequestNotes && (
              <p className="text-sm text-amber-900 mt-2 italic border-l-2 border-amber-400 pl-3">&ldquo;{infoRequestNotes}&rdquo;</p>
            )}
            <Button onClick={() => setActiveTab('kyc')} className="mt-3 bg-amber-600 hover:bg-amber-700 text-white">Update my application &rarr;</Button>
          </div>
        )}
        {isApprovedMember && !isActiveMember && (
          <div className="md:col-span-2 rounded-lg border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold text-green-900">Application Approved!</p>
              <p className="text-sm text-green-700">Activate your membership to receive your certificate and member benefits.</p>
            </div>
            <Button onClick={() => setActiveTab('subscription')} className="bg-green-600 hover:bg-green-700 text-white shrink-0">Activate Membership &rarr;</Button>
          </div>
        )}
        {isActiveMember && (
          <div className="md:col-span-2 rounded-lg border border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold text-blue-900">Active Member{user.memberNumber ? ` — ${user.memberNumber}` : ''}</p>
              <p className="text-sm text-blue-700">Your membership is active.</p>
            </div>
            <Button onClick={() => setActiveTab('certificate')} variant="outline" className="border-blue-300 text-blue-700 shrink-0">View Certificate &rarr;</Button>
          </div>
        )}
        {isActiveMember && daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 30 && (
          <div className="md:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold text-amber-900">Renewal due soon</p>
              <p className="text-sm text-amber-800">Your membership expires in {daysUntilExpiry} day{daysUntilExpiry === 1 ? '' : 's'} (on {new Date(subEndDate!).toLocaleDateString()}). Renew now to stay active.</p>
            </div>
            <Button onClick={() => setActiveTab('subscription')} className="bg-amber-600 hover:bg-amber-700 text-white shrink-0">Renew Now &rarr;</Button>
          </div>
        )}
        {isExpiredMember && (
          <div className="md:col-span-2 rounded-lg border border-red-200 bg-red-50 p-4 flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="font-semibold text-red-900">Membership Expired</p>
              <p className="text-sm text-red-700">Renew your membership to restore access to your certificate and benefits.</p>
            </div>
            <Button onClick={() => setActiveTab('subscription')} className="bg-red-600 hover:bg-red-700 text-white shrink-0">Renew Now &rarr;</Button>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 border-blue-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">My Membership</CardTitle>
              <Users className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-2">
                {getStatusBadge(user.membershipStatus)}
                {getTierBadge(user.membershipTier)}
              </div>
              <div className="mt-3 pt-3 border-t border-gray-100">
                <p className="text-xs text-gray-500">Member ID</p>
                <p className="text-sm font-mono font-semibold text-gray-900">{user.memberNumber || 'Pending activation'}</p>
                {user.memberNumber && <p className="text-[10px] text-gray-400 mt-0.5">Use as your payment reference</p>}
              </div>
              <p className="text-xs text-gray-600 mt-2">This section only shows your account details.</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-emerald-50 to-green-50 border-emerald-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Quick Actions</CardTitle>
              <Award className="h-4 w-4 text-emerald-600" />
            </CardHeader>
            <CardContent className="space-y-2">
              <Button variant="outline" className="w-full" onClick={() => setActiveTab('subscription')}>Manage Subscription</Button>
              <Button variant="outline" className="w-full" onClick={() => setActiveTab('profile')}>Update Profile</Button>
              {!canAccessMemberFeatures && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
                  Subscription expired. Renew to re-enable premium features and certificate access.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        </>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {isAdmin && (
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle>Recent Members</CardTitle>
            </CardHeader>
            <CardContent>
              {loadingMembers ? (
                <div className="space-y-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="space-y-2">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-40" />
                        </div>
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : recentMembers.length === 0 ? (
                <p className="text-sm text-gray-500 text-center py-4">No members found.</p>
              ) : (
                <div className="space-y-4">
                  {recentMembers.map((member) => (
                    <div key={member.id} className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarFallback className="bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600">
                            {member.firstName[0]}{member.lastName[0]}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-gray-900">
                            {member.firstName} {member.lastName}
                          </p>
                          <p className="text-sm text-gray-500">{member.email}</p>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {getStatusBadge(member.membershipStatus)}
                        {getTierBadge(member.membershipTier)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Your Profile</CardTitle>
            <Button variant="ghost" size="sm" onClick={() => setActiveTab('profile')}>Edit</Button>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 mb-6">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600 text-xl">
                  {user.firstName[0]}{user.lastName[0]}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">
                  {user.firstName} {user.lastName}
                </h3>
                <p className="text-gray-600 font-medium">{user.email}</p>
                <div className="flex gap-2 mt-2">
                  {getStatusBadge(user.membershipStatus)}
                  {getTierBadge(user.membershipTier)}
                </div>
              </div>
            </div>
            <div className="space-y-3">
              {user.phone && (
                <div className="flex items-center gap-3 text-sm">
                  <Phone className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-700">{user.phone}</span>
                </div>
              )}
              {user.organization && (
                <div className="flex items-center gap-3 text-sm">
                  <Building className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-700 line-clamp-1">{user.organization}</span>
                </div>
              )}
              {user.city && user.country && (
                <div className="flex items-center gap-3 text-sm">
                  <MapPin className="w-4 h-4 text-gray-400" />
                  <span className="text-gray-700">{user.city}, {user.country}</span>
                </div>
              )}
            </div>
            {certificate && canAccessMemberFeatures && (
              <div className="mt-6 pt-6 border-t">
                <Button
                  className="w-full bg-blue-600 hover:bg-blue-700 font-bold shadow-lg shadow-blue-100"
                  onClick={() => setActiveTab('certificate')}
                >
                  <Award className="w-4 h-4 mr-2" />
                  View & Print Certificate
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-t-lg">
            <div className="flex items-center gap-2">
              <Megaphone className="h-5 w-5" />
              <CardTitle>Latest Announcements</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-6">
            <div className="space-y-4">
              {announcements.length === 0 ? (
                <p className="text-center py-8 text-gray-500 text-sm italic">No recent announcements.</p>
              ) : (
                announcements.slice(0, 3).map((announcement) => (
                  <div key={announcement.id} className="p-4 rounded-xl border border-blue-50 bg-blue-50/30 hover:bg-white hover:shadow-md transition-all duration-300">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-bold text-blue-900">{announcement.title}</h4>
                      <span className="text-[10px] text-gray-400 font-medium">
                        {new Date(announcement.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-700 line-clamp-3 leading-relaxed">{announcement.content}</p>
                  </div>
                ))
              )}
              {announcements.length > 0 && isAdmin && (
                <Button variant="ghost" className="w-full text-blue-600" onClick={() => setActiveTab('announcements')}>
                  View All Announcements
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
