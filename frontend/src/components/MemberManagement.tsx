import { useState, useEffect, useMemo, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import {
  Users,
  UserPlus,
  Search,
  Filter,
  Edit,
  Eye,
  UserCheck,
  UserX,
  Pause,
  Play,
  RefreshCw,
  Download,
  Mail,
  Phone,
  Building,
  Calendar,
  Clock,
  TrendingUp,
  TrendingDown,
  Shield,
  FileText,
  MapPin,
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { MemberStats, User, MembershipStatus, MembershipTier, MembershipCategory } from '@/types';
import { AddMemberDialog } from './AddMemberDialog';
import { MemberList } from './MemberList';
import { DataPagination } from '@/components/ui/data-pagination';
import { useServerPagination } from '@/hooks/usePagination';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateOverview } from '@/components/dashboard/overviewQueries';

interface MemberManagementProps {
  /** Status filter the directory opens with, e.g. 'active' when arriving from the Active Members card. */
  initialStatus?: string;
  /** Open this member's details on arrival (clicked on the overview). */
  initialMemberId?: string;
}

export const MemberManagement = ({ initialStatus = 'all', initialMemberId }: MemberManagementProps) => {
  const [stats, setStats] = useState<MemberStats | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300); return () => clearTimeout(t); }, [searchTerm]);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [tierOptions, setTierOptions] = useState<Array<{ tier: string; name: string }>>([]);
  const [provinceFilter, setProvinceFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');

  useEffect(() => {
    memberService.getMembershipConfig()
      .then((rows: any[]) => setTierOptions(rows || []))
      .catch(() => setTierOptions([]));
  }, []);

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedMember, setSelectedMember] = useState<User | null>(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<MembershipStatus>('active');
  const [statusReason, setStatusReason] = useState('');

  // Search, filters and sort are sent to the server; only the visible page of members is downloaded.
  // Changing any of them goes back to page 1; paging keeps them.
  const listFilters = useMemo(() => ({
    q: debouncedSearch || undefined,
    status: statusFilter,
    tier: tierFilter,
    category: categoryFilter,
    province: provinceFilter,
    district: districtFilter,
    sort: 'newest' as const,
  }), [debouncedSearch, statusFilter, tierFilter, categoryFilter, provinceFilter, districtFilter]);
  const fetchPage = useCallback(
    (page: number, pageSize: number) => memberService.getMembersPage({ ...listFilters, page, pageSize }),
    [listFilters],
  );
  const directory = useServerPagination<User>(fetchPage, { resetKey: JSON.stringify(listFilters), storageKey: 'members' });
  const members = directory.items;
  const isLoading = directory.initialLoading;
  const queryClient = useQueryClient();
  const loadMembers = useCallback(() => { directory.reload(); invalidateOverview(queryClient); }, [directory.reload, queryClient]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (directory.error) toast({ title: 'Error', description: 'Failed to load members', variant: 'destructive' });
  }, [directory.error]);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const stats = await memberService.getMemberStats();
      setStats(stats);
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const handleStatusChange = async (memberId: string, newStatus: MembershipStatus, reason: string) => {
    try {
      await memberService.updateMembershipStatus(memberId, newStatus, reason, 'admin-1', 'admin');
      toast({
        title: 'Status Updated',
        description: `Member status changed to ${newStatus}`,
      });
      loadMembers();
      setStatusDialogOpen(false);
      setSelectedMember(null);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update member status',
        variant: 'destructive',
      });
    }
  };

  const handleMemberAdded = () => {
    // Refresh the member list after adding a new member
    loadMembers();
    loadStats();
  };

  const handleMemberSelect = (member: User) => {
    setSelectedMember(member);
  };

  const handleMemberStatusChange = (memberId: string, newStatus: MembershipStatus, reason?: string) => {
    // If a reason is provided directly, we can process it
    if (reason) {
      handleStatusChange(memberId, newStatus, reason);
    } else {
      // Otherwise open the dialog to collect the reason
      const member = members.find(m => m.id === memberId);
      if (member) {
        setSelectedMember(member);
        setNewStatus(newStatus);
        setStatusReason('');
        setStatusDialogOpen(true);
      }
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    try {
      const success = await memberService.deleteMember(memberId);
      if (success) {
        toast({
          title: 'Member Deleted',
          description: 'The member has been successfully deleted.',
        });
        loadMembers(); // the next member moves up onto this page
        loadStats();
      } else {
        toast({
          title: 'Error',
          description: 'Member not found or could not be deleted.',
          variant: 'destructive',
        });
        loadMembers(); // Revert on failure
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error && error.message
          ? error.message
          : 'Failed to delete member.',
        variant: 'destructive',
      });
      loadMembers(); // Revert on failure
    }
  };

  const getStatusBadge = (status: MembershipStatus) => {
    const variants = {
      active: 'bg-green-100 text-green-800 hover:bg-green-100',
      pending: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      inactive: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
      suspended: 'bg-red-100 text-red-800 hover:bg-red-100',
      expired: 'bg-orange-100 text-orange-800 hover:bg-orange-100',
    };
    return <Badge className={variants[status]}>{status}</Badge>;
  };

  const getTierBadge = (tier: MembershipTier) => {
    const variants = {
      bronze: 'bg-orange-100 text-orange-800 hover:bg-orange-100',
      silver: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
      gold: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      student: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      institution: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100',
    };
    return <Badge className={variants[tier]}>{tier}</Badge>;
  };

  const getCategoryBadge = (category: MembershipCategory) => {
    const variants = {
      individual: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      student: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',
      institutional: 'bg-purple-100 text-purple-800 hover:bg-purple-100',
    };
    return <Badge className={variants[category]}>{category}</Badge>;
  };

  // Exports exactly what is currently filtered on screen. Contains personal data —
  // downloaded files should be handled according to MISA's data protection obligations.
  const [exporting, setExporting] = useState(false);
  const exportFilteredCsv = async () => {
    // The screen holds one page; the export asks the server for every member matching the same filters.
    setExporting(true);
    let filteredMembers: User[];
    try {
      filteredMembers = await memberService.getMembersFiltered(listFilters);
    } catch (error) {
      toast({ title: 'Export failed', description: error instanceof Error ? error.message : 'Try again.', variant: 'destructive' });
      setExporting(false);
      return;
    }
    setExporting(false);
    // A cell starting with = + - @ (or a tab / carriage return) is run as a formula by Excel and Sheets.
    // Names come from public sign-up forms, so such cells are prefixed with an apostrophe to stay plain text.
    const esc = (v: unknown) => {
      let str = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
      return /[",\n\r]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    };
    const headers = ['Member ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Category', 'Tier', 'Status', 'Province', 'District'];
    const rows = filteredMembers.map((m) => [
      m.memberNumber || '', m.firstName, m.lastName, m.email, m.phone || '',
      m.membershipCategory || '', m.membershipTier || '', m.membershipStatus || '',
      m.province || '', m.district || '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\n');
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `misa-members-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };


  const StatsOverview = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Members</CardTitle>
          <Users className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums tracking-tight">{stats?.totalMembers || 0}</div>
          <p className="text-xs text-blue-600">+{stats?.newMembersThisMonth || 0} this month</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Active Members</CardTitle>
          <TrendingUp className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums tracking-tight">{stats?.activeMembers || 0}</div>
          <p className="text-xs text-green-600">
            {stats?.totalMembers ? Math.round((stats.activeMembers / stats.totalMembers) * 100) : 0}% active
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Pending Approvals</CardTitle>
          <Clock className="h-4 w-4 text-amber-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums tracking-tight">{stats?.pendingApprovals || 0}</div>
          <p className="text-xs text-amber-600">Requires review</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Suspended</CardTitle>
          <TrendingDown className="h-4 w-4 text-red-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums tracking-tight">{stats?.byStatus?.suspended || 0}</div>
          <p className="text-xs text-red-600">Inactive members</p>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Member Management</h2>
          <p className="text-gray-600 mt-1">
            Manage member profiles, status, and lifecycle
          </p>
        </div>
        <div className="flex gap-2">
          <AddMemberDialog onMemberAdded={handleMemberAdded} />
          <Button variant="outline" onClick={() => { loadMembers(); loadStats(); }}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <StatsOverview />

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Member Directory</CardTitle>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search members..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 w-64"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                </SelectContent>
              </Select>
              <Select value={tierFilter} onValueChange={setTierFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Tier" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Tiers</SelectItem>
                  {tierOptions.map((t) => (
                    <SelectItem key={t.tier} value={t.tier}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={provinceFilter}
                onValueChange={(v) => { setProvinceFilter(v); setDistrictFilter('all'); }}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Province" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Provinces</SelectItem>
                  {ZAMBIA_PROVINCES.map((pv) => (
                    <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={districtFilter}
                onValueChange={setDistrictFilter}
                disabled={provinceFilter === 'all'}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder={provinceFilter === 'all' ? 'All Districts' : 'District'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Districts</SelectItem>
                  {districtsFor(provinceFilter === 'all' ? undefined : provinceFilter).map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={exportFilteredCsv} disabled={directory.total === 0 || exporting}>
                <Download className="w-4 h-4 mr-2" />
                {exporting ? 'Exporting…' : `Export CSV (${directory.total.toLocaleString()})`}
              </Button>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="institutional">Institutional</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8">
              <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
              <p className="text-gray-600">Loading members...</p>
            </div>
          ) : (
            <div className={directory.loading ? 'opacity-60 transition-opacity duration-150' : 'transition-opacity duration-150'} aria-busy={directory.loading || undefined}>
              {directory.total === 0 && !initialMemberId ? (
                <p className="py-8 text-center text-sm text-misa-muted">
                  {directory.error ? 'Members could not be loaded.' : 'No members match your search and filters.'}
                </p>
              ) : (
                <MemberList
                  members={members}
                  onMemberSelect={handleMemberSelect}
                  onStatusChange={handleMemberStatusChange}
                  onDeleteMember={handleDeleteMember}
                  onMembersChanged={() => { loadMembers(); loadStats(); }}
                  openMemberId={initialMemberId}
                  footer={<DataPagination {...directory.pagination} busy={directory.loading} itemLabel="members" />}
                />
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Status Change Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Member Status</DialogTitle>
            <DialogDescription>
              Update the membership status for {selectedMember?.firstName} {selectedMember?.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>New Status *</Label>
              <Select value={newStatus} onValueChange={(v) => setNewStatus(v as MembershipStatus)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Reason *</Label>
              <Textarea
                placeholder="Enter the reason for status change..."
                value={statusReason}
                onChange={(e) => setStatusReason(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => selectedMember && handleStatusChange(selectedMember.id, newStatus, statusReason)}
            >
              Update Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
