import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePageMeta } from '@/hooks/usePageMeta';
import { Announcement, Document, MemberStats, Payment, Subscription } from '@/types';
import { Navigate, useSearchParams } from 'react-router-dom';
import { BackupManager } from '@/components/dashboard/BackupManager';
import { AuditLogViewer } from '@/components/AuditLogViewer';
import { RegistrationApproval } from '@/components/RegistrationApproval';
import { MemberManagement } from '@/components/MemberManagement';
import { MemberProfile } from '@/components/MemberProfile';
import { MyDataCard } from '@/components/MyDataCard';
import { MembershipCertificate } from '@/components/MembershipCertificate';
import { KycApplicationForm } from '@/components/KycApplicationForm';
import { memberService } from '@/services/memberService';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { OverviewTab } from '@/components/dashboard/OverviewTab';
import { SubscriptionTab } from '@/components/dashboard/SubscriptionTab';
import { AnalyticsTab } from '@/components/dashboard/AnalyticsTab';
import { PaymentsTab } from '@/components/dashboard/PaymentsTab';
import { NotificationsTab } from '@/components/dashboard/NotificationsTab';
import { AnnouncementsTab } from '@/components/dashboard/AnnouncementsTab';
import { SettingsTab } from '@/components/dashboard/SettingsTab';
import { FinanceAccountsTab } from '@/components/dashboard/FinanceAccountsTab';
import { ManualChangesTab } from '@/components/dashboard/ManualChangesTab';
import { toast } from 'sonner';
import { Megaphone as MegaphoneIcon, Menu } from 'lucide-react';
// Tabs that KPI cards and other links can open through /dashboard?tab=...
const LINKABLE_TABS = new Set(['overview', 'members', 'approvals', 'payments', 'analytics', 'announcements', 'subscription', 'profile', 'notifications', 'finance-accounts', 'manual-changes', 'audit', 'backup', 'settings']);

const Dashboard = () => {
  usePageMeta({ title: 'Dashboard | MISA Zambia Membership Platform', path: '/dashboard', noindex: true });
  const { user, logout, hasRole, hasPermission } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    const t = new URLSearchParams(window.location.search).get('tab') || '';
    if (LINKABLE_TABS.has(t)) return t;
    // Finance staff have no overview: they land on Payments.
    return user?.role === 'finance' ? 'payments' : 'overview';
  });
  // What a link asked a screen to open with: the directory's status filter or one member, one application to
  // review, or a payments search. The nonce remounts that screen so a second click always re-applies it.
  const readNav = (p: URLSearchParams) => ({
    status: p.get('status') === 'active' ? 'active' : 'all',
    memberId: p.get('member') || undefined,
    applicationId: p.get('application') || undefined,
    paymentSearch: p.get('q') || undefined,
  });
  const [linkNav, setLinkNav] = useState(() => ({ ...readNav(new URLSearchParams(window.location.search)), nonce: 0 }));
  const directoryNav = linkNav;
  // Normal navigation (sidebar, buttons) opens screens unfiltered.
  const goTab = useCallback((tab: string) => {
    setLinkNav((d) => (d.status === 'all' && !d.memberId && !d.applicationId && !d.paymentSearch
      ? d
      : { status: 'all', memberId: undefined, applicationId: undefined, paymentSearch: undefined, nonce: d.nonce + 1 }));
    setActiveTab(tab);
  }, []);
  // Links such as the KPI cards and overview rows arrive as /dashboard?tab=members&status=active,
  // ?tab=members&member=<id>, ?tab=approvals&application=<id> or ?tab=payments&q=<receipt>.
  // Apply once, then tidy the address bar.
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (!tab) return;
    if (LINKABLE_TABS.has(tab)) {
      setLinkNav((d) => ({ ...readNav(searchParams), nonce: d.nonce + 1 }));
      setActiveTab(tab);
      setSidebarOpen(false);
    }
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);
  // MISA requires two-step sign-in for this staff role and it is not on yet: only My account is available (the server
  // refuses everything else too). Any other tab bounces back here until it is set up. (Declared after the link handler
  // above so that, when both run together, this one wins.)
  const mustSetUp2fa = !!user?.twoFactorSetupRequired;
  useEffect(() => {
    if (mustSetUp2fa && activeTab !== 'profile') setActiveTab('profile');
  }, [mustSetUp2fa, activeTab]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Desktop: the menu can shrink to an icon rail; the choice is remembered on this device.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => { try { return localStorage.getItem('sidebarCollapsed') === '1'; } catch { return false; } });
  const toggleSidebarCollapsed = () => setSidebarCollapsed((c) => { const n = !c; try { localStorage.setItem('sidebarCollapsed', n ? '1' : '0'); } catch { /* ignore */ } return n; });
  // Navy-and-neutral colour tokens apply while the dashboard is open (on <html>, so dialogs and menus match too).
  useEffect(() => {
    document.documentElement.classList.add('dashboard-theme');
    return () => document.documentElement.classList.remove('dashboard-theme');
  }, []);
  const [certificate, setCertificate] = useState<Document | null>(null);
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null);
  const [userPayments, setUserPayments] = useState<Payment[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  // A ref, not state: remembering the newest announcement must not re-create loadAnnouncements, which would
  // re-run the loading effect and fetch the stats and announcements a second time.
  const lastAnnouncementRef = useRef<string | null>(null);
  // Signatories come from Settings (GET /api/config/certificate); nothing is hard-coded here.
  const [certConfig, setCertConfig] = useState({
    signatory1Name: '', signatory1Title: '', signatory1Script: '',
    signatory2Name: '', signatory2Title: '', signatory2Script: '',
  });
  const [stats, setStats] = useState<MemberStats>({
    totalMembers: 0,
    activeMembers: 0,
    pendingMembers: 0,
    expiredMembers: 0,
    byStatus: {
      active: 0,
      pending: 0,
      inactive: 0,
      suspended: 0,
      expired: 0,
    },
    newMembersThisMonth: 0,
    revenueThisMonth: 0,
    revenueThisYear: 0,
    pendingApprovals: 0,
    expiringSoon: 0,
    approvedTotal: 0,
    byProvince: [],
    byCategory: {
      individual: 0,
      student: 0,
      institutional: 0,
    },
    byTier: {
      bronze: 0,
      silver: 0,
      gold: 0,
      student: 0,
      institutional: 0,
      associate: 0,
    },
  });

  const isAdmin = hasRole(['admin']);
  const isFinance = hasRole(['finance']);
  const [waitingPayments, setWaitingPayments] = useState(0);
  const hasActiveSubscription =
    !!currentSubscription && new Date(currentSubscription.endDate).getTime() > Date.now();
  const canAccessMemberFeatures = isAdmin || hasActiveSubscription;

  const loadAnnouncements = useCallback(async () => {
    try {
      const data = await memberService.getAnnouncements(undefined, user?.id);
      setAnnouncements(data);
      
      // Notify if new announcement arrived
      const lastAnnouncementId = lastAnnouncementRef.current;
      if (data.length > 0 && lastAnnouncementId && data[0].id !== lastAnnouncementId) {
        toast.info(data[0].title, {
          description: data[0].content.substring(0, 100) + '...',
          icon: <MegaphoneIcon className="h-4 w-4 text-blue-600" />,
          action: {
            label: 'View',
            onClick: () => setActiveTab('notifications')
          }
        });
      }
      
      if (data.length > 0) {
        lastAnnouncementRef.current = data[0].id;
      }
    } catch (error) {
      console.error('Failed to load announcements:', error);
    }
  }, [user?.id]);

  const loadSubscriptionData = useCallback(async () => {
    if (!user) return;
    try {
      const [sub, payments] = await Promise.all([
        memberService.getCurrentSubscription(user.id),
        memberService.getPayments(user.id)
      ]);
      setCurrentSubscription(sub);
      setUserPayments(payments);
    } catch (error) {
      console.error('Failed to load subscription data:', error);
    }
  }, [user]);

  const loadCertificate = useCallback(async () => {
    if (!user) return;
    try {
      const cert = await memberService.getCertificate(user.id);
      setCertificate(cert);
    } catch (error) {
      console.error('Failed to load certificate:', error);
    }
  }, [user]);

  const [statsReady, setStatsReady] = useState(false);
  const loadStats = useCallback(async () => {
    if (!isAdmin) { setStatsReady(true); return; }
    try {
      const memberStats = await memberService.getMemberStats();
      setStats(memberStats);
    } catch (error) {
      console.error('Failed to load stats:', error);
    } finally {
      setStatsReady(true);
    }
  }, [isAdmin]);

  // KPI totals on the overview stay current: refreshed when the window regains focus and every 60 seconds while
  // the page is visible (the cards' own lists refresh the same way through React Query).
  useEffect(() => {
    if (!isAdmin || activeTab !== 'overview') return;
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < 5_000) return;
      last = Date.now();
      loadStats();
    };
    const timer = setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [isAdmin, activeTab, loadStats]);

  useEffect(() => {
    fetch('/api/config/certificate').then(r => r.json()).then(setCertConfig).catch(() => {});
  }, []);
  useEffect(() => {
    loadStats();
    if (user && !isAdmin && !isFinance) {
      loadCertificate();
      loadSubscriptionData();
    }
    loadAnnouncements();
  }, [activeTab, isAdmin, isFinance, loadAnnouncements, loadCertificate, loadStats, loadSubscriptionData, user]);

  // Finance: how many reported payments are waiting. The report itself is the notification (badge on the Payments item).
  const refreshWaiting = useCallback(() => {
    if (!isFinance) return;
    memberService.getPaymentSummary().then((s) => setWaitingPayments(s.waiting)).catch(() => {});
  }, [isFinance]);
  useEffect(() => {
    refreshWaiting();
    if (!isFinance) return;
    const timer = setInterval(refreshWaiting, 60_000);
    return () => clearInterval(timer);
  }, [isFinance, refreshWaiting]);

  useEffect(() => {
    if (isAdmin) return;
    const restrictedTabs = new Set(['certificate']);
    if (!canAccessMemberFeatures && restrictedTabs.has(activeTab)) {
      setActiveTab('subscription');
      toast.warning('Your subscription has expired. Renew to access this feature.');
    }
  }, [activeTab, canAccessMemberFeatures, isAdmin]);

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Members who have not submitted their application yet (draft), or whom MISA asked for more
  // information (requires_info), finish it in the registration wizard.
  if (!isAdmin && !isFinance && (!user.registrationStatus || user.registrationStatus === 'draft' || user.registrationStatus === 'requires_info')) {
    return <Navigate to="/register" replace />;
  }

  const renderContent = () => {
    // Finance sees only Payments, Notifications and its own profile (the server enforces the same limits).
    if (isFinance && !['payments', 'notifications', 'profile'].includes(activeTab)) {
      return <PaymentsTab role="finance" onChanged={refreshWaiting} />;
    }
    const overviewTab = (
      <OverviewTab
        user={user}
        isAdmin={isAdmin}
        canAccessMemberFeatures={canAccessMemberFeatures}
        stats={stats}
        statsReady={statsReady}
        announcements={announcements}
        setActiveTab={goTab}
      />
    );
    switch (activeTab) {
      case 'overview':
        return overviewTab;
      case 'members':
        return isAdmin ? <MemberManagement key={directoryNav.nonce} initialStatus={directoryNav.status} initialMemberId={directoryNav.memberId} /> : overviewTab;
      case 'approvals':
        return isAdmin ? <RegistrationApproval key={linkNav.nonce} initialApplicationId={linkNav.applicationId} /> : overviewTab;
      case 'subscription':
        return (
          <SubscriptionTab 
            user={user} 
            currentSubscription={currentSubscription} 
            userPayments={userPayments} 
            loadSubscriptionData={loadSubscriptionData}
            setStats={setStats}
            setActiveTab={setActiveTab}
          />
        );
      case 'analytics':
        return isAdmin ? <AnalyticsTab stats={stats} /> : overviewTab;
      case 'payments':
        return isAdmin ? <PaymentsTab key={linkNav.nonce} role="admin" initialSearch={linkNav.paymentSearch} /> : isFinance ? <PaymentsTab role="finance" onChanged={refreshWaiting} /> : overviewTab;
      case 'finance-accounts':
        return isAdmin ? <FinanceAccountsTab /> : overviewTab;
      case 'manual-changes':
        return isAdmin ? <ManualChangesTab /> : overviewTab;
      case 'backup':
        return isAdmin ? <BackupManager /> : overviewTab;
      case 'audit':
        return isAdmin ? <AuditLogViewer /> : overviewTab;
      case 'notifications':
        return <NotificationsTab announcements={announcements} />;
      case 'announcements':
        return isAdmin ? <AnnouncementsTab user={user} /> : overviewTab;
      case 'kyc':
        return !isAdmin && (user.registrationStatus === 'draft' || user.registrationStatus === 'requires_info' || !user.registrationStatus) ? (
          <KycApplicationForm
            user={user}
            onSubmitted={async () => {
              await loadSubscriptionData();
              setActiveTab('subscription');
            }}
          />
        ) : overviewTab;
      case 'settings':
        return isAdmin ? <SettingsTab /> : <div className="space-y-6"><MemberProfile isOwnProfile={true} userId={user.id} /><MyDataCard /></div>;
      case 'profile':
        return <div className="space-y-6"><MemberProfile isOwnProfile={true} userId={user.id} />{!isAdmin && !isFinance && <MyDataCard />}</div>;
      case 'certificate':
        return (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-gray-900 print:hidden no-print">Official Membership Certificate</h2>
            <MembershipCertificate 
              memberName={`${user.firstName} ${user.lastName}`}
              membershipCategory={user.membershipCategory || ''}
              membershipTier={user.membershipTier || ''}
              memberId={user.memberNumber || 'Pending Assignment'}
              validFrom={currentSubscription ? new Date(currentSubscription.startDate).toLocaleDateString() : 'N/A'}
              validTo={currentSubscription ? new Date(currentSubscription.endDate).toLocaleDateString() : 'N/A'}
              signatory1Name={certConfig.signatory1Name}
              signatory1Title={certConfig.signatory1Title}
              signatory1Script={certConfig.signatory1Script}
              signatory2Name={certConfig.signatory2Name}
              signatory2Title={certConfig.signatory2Title}
              signatory2Script={certConfig.signatory2Script}
            />
          </div>
        );
      default:
        return overviewTab;
    }
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Mobile backdrop */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-20 bg-black/40 transition-opacity duration-300 ease-out-strong lg:hidden print:hidden ${sidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
        onClick={() => setSidebarOpen(false)}
      />

      <div className="print:hidden contents">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={goTab}
        user={user}
        isAdmin={isAdmin}
        isFinance={isFinance}
        waitingPayments={waitingPayments}
        canAccessMemberFeatures={canAccessMemberFeatures}
        hasPermission={hasPermission}
        certificate={certificate}
        logout={logout}
        registrationStatus={user.registrationStatus}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapsed}
      />
      </div>

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile top bar */}
        <div className="lg:hidden print:hidden flex items-center justify-between px-4 py-3 bg-white border-b border-gray-200">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100"
          >
            <Menu className="h-6 w-6" />
          </button>
          <span className="font-bold text-gray-900 text-sm">MISA Zambia</span>
          <div className="w-8" />
        </div>

        <div className="flex-1 overflow-y-auto overflow-x-hidden">
          <div className="px-4 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-8">
            {renderContent()}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
