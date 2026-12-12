import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Users,
  TrendingUp,
  Coins,
  Clock,
  BarChart3,
  MapPin,
  ChevronRight
} from 'lucide-react';
import { AnalyticsRecentActivity, MemberStats } from '@/types';
import { memberService } from '@/services/memberService';
import { DataPagination } from '@/components/ui/data-pagination';
import { useClientPagination } from '@/hooks/usePagination';

const ACTIVITY_PAGE = 8;
const ACTIVITY_SIZES = [8, 16, 32, 50];

interface AnalyticsTabProps {
  stats: MemberStats;
}

interface TierLite {
  tier: string;
  name: string;
}

const getDotClass = (type: AnalyticsRecentActivity['type']) => {
  if (type === 'payment_failed' || type === 'application_rejected') return 'bg-red-500';
  if (type === 'payment_completed' || type === 'application_approved') return 'bg-green-500';
  if (type === 'application_review') return 'bg-amber-500';
  return 'bg-blue-500';
};

const formatRelativeTime = (isoDate: string) => {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) return '';
  const diffMs = Date.now() - time;
  const minutes = Math.floor(diffMs / (1000 * 60));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return minutes + ' minute' + (minutes === 1 ? '' : 's') + ' ago';
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours + ' hour' + (hours === 1 ? '' : 's') + ' ago';
  const days = Math.floor(hours / 24);
  if (days < 30) return days + ' day' + (days === 1 ? '' : 's') + ' ago';
  return new Date(isoDate).toLocaleDateString();
};
export const AnalyticsTab = ({ stats }: AnalyticsTabProps) => {
  const [recentActivity, setRecentActivity] = useState<AnalyticsRecentActivity[]>([]);
  // Newest first, 8 a page (the last 200 events are loaded).
  const { pageItems: activityPage, pagination: activityPager } = useClientPagination(recentActivity, { storageKey: 'analyticsActivity', defaultPageSize: ACTIVITY_PAGE, pageSizeOptions: ACTIVITY_SIZES });
  const [activityLoading, setActivityLoading] = useState(true);
  const [tiers, setTiers] = useState<TierLite[]>([]);

  useEffect(() => {
    let mounted = true;

    const loadActivity = async () => {
      setActivityLoading(true);
      try {
        const events = await memberService.getRecentActivity(200);
        if (!mounted) return;
        setRecentActivity(events);
      } catch {
        if (!mounted) return;
        setRecentActivity([]);
      } finally {
        if (mounted) setActivityLoading(false);
      }
    };

    const loadTiers = async () => {
      try {
        const data = await memberService.getMembershipConfig();
        if (mounted) setTiers(data || []);
      } catch {
        if (mounted) setTiers([]);
      }
    };

    loadActivity();
    loadTiers();
    return () => {
      mounted = false;
    };
  }, []);

  const totalTierMembers = Object.values(stats.byTier).reduce((sum, count) => sum + count, 0);
  const provinceRows = stats.byProvince || [];
  const approvedTotal = stats.approvedTotal || 0;
  const [expandedProvince, setExpandedProvince] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Analytics & Reports</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <Coins className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums tracking-tight">ZMW {stats.revenueThisYear.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <p className="text-xs text-muted-foreground">Year to date</p>
          </CardContent>
        </Card>
        <Card className={stats.expiringSoon > 0 ? 'border-amber-200 bg-amber-50/50' : ''}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
            <Clock className={`h-4 w-4 ${stats.expiringSoon > 0 ? 'text-amber-600' : 'text-muted-foreground'}`} />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-semibold tabular-nums tracking-tight ${stats.expiringSoon > 0 ? 'text-amber-700' : ''}`}>{stats.expiringSoon}</div>
            <p className="text-xs text-muted-foreground">Memberships expiring in 30 days</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Member Growth</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums tracking-tight">+{stats.newMembersThisMonth}</div>
            <p className="text-xs text-muted-foreground">This month</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Rate</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums tracking-tight">{Math.round((stats.activeMembers / Math.max(stats.totalMembers, 1)) * 100)}%</div>
            <p className="text-xs text-muted-foreground">Member engagement</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expired Members</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums tracking-tight">{stats.expiredMembers}</div>
            <p className="text-xs text-muted-foreground">Subscriptions lapsed</p>
          </CardContent>
        </Card>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Membership Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {tiers.length === 0 && (
                <p className="text-sm text-gray-500">No tier data available.</p>
              )}
              {tiers.map((tier) => {
                const count = stats.byTier[tier.tier as keyof typeof stats.byTier] || 0;
                const percentage = totalTierMembers > 0 ? (count / totalTierMembers) * 100 : 0;
                return (
                  <div key={tier.tier} className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium text-gray-900">{tier.name}</span>
                      <span className="text-gray-600">{count} members ({percentage.toFixed(1)}%)</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full"
                        style={{ width: percentage + '%' }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {activityLoading && (
                <p className="text-sm text-gray-500">Loading recent activity...</p>
              )}
              {!activityLoading && recentActivity.length === 0 && (
                <p className="text-sm text-gray-500">No recent activity found.</p>
              )}
              {!activityLoading && activityPage.map((event) => (
                <div key={event.id} className="flex items-center gap-3">
                  <div className={"w-2 h-2 rounded-full " + getDotClass(event.type)} />
                  <div className="flex-1">
                    <p className="text-sm font-medium text-gray-900">{event.title}</p>
                    <p className="text-xs text-gray-500">
                      {event.description} {formatRelativeTime(event.timestamp)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            {!activityLoading && recentActivity.length > ACTIVITY_PAGE && (
              <DataPagination {...activityPager} pageSizeOptions={ACTIVITY_SIZES} itemLabel="events" className="mt-4" />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-gray-500" />
            Members by Province
          </CardTitle>
          <p className="text-sm text-gray-500">
            Approved members{approvedTotal > 0 ? ` \u2014 ${approvedTotal} total` : ''}. Select a province to see its districts.
          </p>
        </CardHeader>
        <CardContent>
          {provinceRows.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">
              No approved members yet. Once applications are approved, their provincial breakdown appears here.
            </p>
          ) : (
            <div className="space-y-5">
              {provinceRows.map((row) => {
                const unspecified = row.province === 'Not specified';
                const pct = approvedTotal > 0 ? (row.total / approvedTotal) * 100 : 0;
                const open = expandedProvince === row.province;
                return (
                  <div key={row.province}>
                    <button
                      type="button"
                      onClick={() => setExpandedProvince(open ? null : row.province)}
                      className="w-full text-left"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className={"flex items-center gap-1 font-medium " + (unspecified ? "text-gray-400 italic" : "text-gray-900")}>
                          <ChevronRight className={"h-3.5 w-3.5 transition-transform " + (open ? "rotate-90" : "")} />
                          {row.province}
                        </span>
                        <span className="text-sm text-gray-600">
                          {row.total} member{row.total === 1 ? '' : 's'} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className={"h-full rounded-full " + (unspecified ? "bg-gray-400" : "bg-blue-600")}
                          style={{ width: pct + '%' }}
                        />
                      </div>
                    </button>
                    {open && (
                      <div className="mt-3 ml-5 space-y-2.5 border-l border-gray-200 pl-4">
                        {row.districts.map((d) => {
                          const dPct = row.total > 0 ? (d.total / row.total) * 100 : 0;
                          return (
                            <div key={d.district}>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm text-gray-600">{d.district}</span>
                                <span className="text-xs text-gray-500">
                                  {d.total} ({dPct.toFixed(1)}%)
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                                <div className="h-full rounded-full bg-blue-400" style={{ width: dPct + '%' }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {provinceRows.some((r) => r.province === 'Not specified') && (
            <p className="mt-5 text-xs text-amber-700 bg-amber-50 border-l-2 border-amber-400 pl-3 py-2 rounded-r">
              Some approved members have no province recorded. Set their province and district from the member directory so they appear in this breakdown.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
