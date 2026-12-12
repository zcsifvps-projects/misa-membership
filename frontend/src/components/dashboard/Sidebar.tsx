import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard, Users, CreditCard, BarChart3, Database,
  FileText, Bell, User as UserIcon, Award, LogOut, UserCheck,
  Megaphone, ClipboardList, X, Settings, ChevronDown, Server, Coins, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { Document, User } from '@/types';
import { PersonAvatar } from '@/components/members/MemberParts';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

const roleLabel = (role?: string) => (role === 'admin' ? 'Administrator' : role === 'member' ? 'Member' : role === 'guest' ? 'Guest' : '');

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isAdmin: boolean;
  /** Finance staff: Payments, Notifications and own profile only. */
  isFinance?: boolean;
  /** Reported payments waiting for finance (badge on the Payments item). */
  waitingPayments?: number;
  canAccessMemberFeatures: boolean;
  hasPermission: (p: string) => boolean;
  certificate: Document | null;
  logout: () => void;
  /** Authenticated profile: drives the avatar, full name and role in the footer. */
  user: User;
  registrationStatus?: string;
  isOpen?: boolean;
  onClose?: () => void;
  /** Desktop only: shrink the menu to a narrow icon rail. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar = ({ activeTab, setActiveTab, isAdmin, isFinance = false, waitingPayments = 0, canAccessMemberFeatures, hasPermission, certificate, logout, user, registrationStatus, isOpen = false, onClose, collapsed = false, onToggleCollapse }: SidebarProps) => {
  const isStaffUser = isAdmin || isFinance;
  const handleNav = (tab: string) => { setActiveTab(tab); onClose?.(); };
  const fullName = `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
  const logoutButton = (
    <Button
      variant="ghost"
      size="sm"
      aria-label="Logout"
      className="sb-logout shrink-0 gap-1.5 px-2 font-medium text-misa-danger hover:bg-misa-danger-tint hover:text-misa-danger"
      onClick={logout}
    >
      <LogOut className="h-4 w-4 shrink-0" /><span className="sb-logout-label">Logout</span>
    </Button>
  );

  const profileLink = (
    <button
      type="button"
      aria-label={`View profile, ${fullName}`}
      aria-current={activeTab === 'profile' ? 'page' : undefined}
      onClick={() => handleNav('profile')}
      className={`sb-profile flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md p-1.5 text-left transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeTab === 'profile' ? 'bg-slate-100' : ''}`}
    >
      <span className="shrink-0"><PersonAvatar firstName={user.firstName} lastName={user.lastName} src={user.avatar} /></span>
      <span className="sb-user-text min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold leading-5 text-misa-ink">{fullName}</span>
        {roleLabel(user.role) && <span className="block truncate text-xs text-misa-muted">{roleLabel(user.role)}</span>}
      </span>
    </button>
  );

  const groupFor: Record<string, string> = {
    members: 'members', approvals: 'members',
    backup: 'system', audit: 'system', 'finance-accounts': 'system', 'manual-changes': 'system',
    profile: 'settings', subscription: isAdmin ? 'settings' : '', settings: 'settings',
  };
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const g = groupFor[activeTab];
    return g ? { [g]: true } : {};
  });
  const toggle = (g: string) => setOpenGroups((prev) => ({ ...prev, [g]: !prev[g] }));
  const isGroupOpen = (g: string) => openGroups[g] || groupFor[activeTab] === g;

  const itemCls = () => `w-full justify-start`;
  const childCls = (active: boolean) => `sb-child w-full justify-start pl-11 text-sm ${active ? '' : 'text-gray-600'}`;

  const GroupHeader = ({ id, icon, label }: { id: string; icon: React.ReactNode; label: string }) => (
    <Button
      variant={groupFor[activeTab] === id ? "secondary" : "ghost"}
      className="w-full justify-start"
      title={label}
      onClick={() => { if (collapsed) { onToggleCollapse?.(); setOpenGroups((prev) => ({ ...prev, [id]: true })); } else { toggle(id); } }}
    >
      {icon}
      <span className="truncate flex-1 text-left sb-label">{label}</span>
      <ChevronDown className={`sb-chevron h-4 w-4 shrink-0 ml-auto transition-transform ${isGroupOpen(id) ? 'rotate-180' : ''}`} />
    </Button>
  );

  return (
    <div className={`${collapsed ? 'sb-collapsed lg:w-[4.5rem]' : 'lg:w-64'} fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-gray-200 flex flex-col transition-transform duration-300 ease-drawer ${isOpen ? "translate-x-0" : "-translate-x-full"} lg:relative lg:inset-y-auto lg:left-auto lg:z-auto lg:translate-x-0 lg:flex lg:shrink-0 lg:transition-[width] lg:duration-200`}>
      <div className="sb-head relative border-b border-gray-200 px-4 py-4">
        <button className="absolute top-3 right-3 lg:hidden text-gray-400 hover:text-gray-600" onClick={onClose} aria-label="Close menu"><X className="h-5 w-5" /></button>
        <div className="flex flex-col items-center justify-center gap-2">
          <img src="/misa-logo-trim.png" alt="MISA Zambia Logo" width={297} height={112} className="sb-logo h-auto w-[10.5rem] max-w-full object-contain" />
          <div className="sb-brand-text text-center">
            {/* The logo already reads MISA Zambia; the name stays for screen readers as the page heading. */}
            <h1 className="sr-only">MISA Zambia</h1>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gray-500">Management System</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 min-h-0 p-4 overflow-y-auto" aria-label="Dashboard menu">
        <div className="space-y-1">
          {!isFinance && <Button title="Overview" variant={activeTab === "overview" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("overview")}><LayoutDashboard className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Overview</span></Button>}

          {isAdmin && (
            <div>
              <GroupHeader id="members" icon={<Users className="mr-3 h-4 w-4 shrink-0" />} label="Members" />
              {isGroupOpen("members") && (
                <div className="mt-1 space-y-1">
                  <Button title="Directory" variant={activeTab === "members" ? "default" : "ghost"} className={childCls(activeTab === "members")} onClick={() => handleNav("members")}><span className="truncate sb-label">Directory</span></Button>
                  {hasPermission("members:approve") && <Button title="Approvals" variant={activeTab === "approvals" ? "default" : "ghost"} className={childCls(activeTab === "approvals")} onClick={() => handleNav("approvals")}><span className="truncate sb-label">Approvals</span></Button>}
                </div>
              )}
            </div>
          )}

          {!isAdmin && !isFinance && <Button title="Subscription" variant={activeTab === "subscription" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("subscription")}><CreditCard className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Subscription</span></Button>}

          {!isAdmin && !isFinance && (!registrationStatus || registrationStatus === "draft" || registrationStatus === "requires_info") && <Button title="Submit KYC" variant={activeTab === "kyc" ? "default" : "ghost"} className="w-full justify-start text-amber-700 hover:text-amber-800 font-semibold" onClick={() => handleNav("kyc")}><ClipboardList className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Submit KYC</span></Button>}

          {isAdmin && <Button title="Analytics" variant={activeTab === "analytics" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("analytics")}><BarChart3 className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Analytics</span></Button>}
          {(isAdmin || isFinance) && (
            <Button title={waitingPayments > 0 ? `Payments (${waitingPayments} waiting)` : 'Payments'} variant={activeTab === "payments" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("payments")}>
              <Coins className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Payments</span>
              {waitingPayments > 0 && (
                <span aria-label={`${waitingPayments} waiting for confirmation`} className="sb-label ml-auto min-w-[1.25rem] rounded-full bg-misa-pending-tint px-1.5 text-center text-xs font-semibold leading-5 text-misa-pending-text">{waitingPayments}</span>
              )}
            </Button>
          )}

          {isAdmin && (
            <div>
              <GroupHeader id="system" icon={<Server className="mr-3 h-4 w-4 shrink-0" />} label="System" />
              {isGroupOpen("system") && (
                <div className="mt-1 space-y-1">
                  {hasPermission("system:backup") && <Button title="Backup &amp; DR" variant={activeTab === "backup" ? "default" : "ghost"} className={childCls(activeTab === "backup")} onClick={() => handleNav("backup")}><span className="truncate sb-label">Backup &amp; DR</span></Button>}
                  {hasPermission("audit:read") && <Button title="Audit Logs" variant={activeTab === "audit" ? "default" : "ghost"} className={childCls(activeTab === "audit")} onClick={() => handleNav("audit")}><span className="truncate sb-label">Audit Logs</span></Button>}
                  <Button title="Finance accounts" variant={activeTab === "finance-accounts" ? "default" : "ghost"} className={childCls(activeTab === "finance-accounts")} onClick={() => handleNav("finance-accounts")}><span className="truncate sb-label">Finance accounts</span></Button>
                  <Button title="Manual changes" variant={activeTab === "manual-changes" ? "default" : "ghost"} className={childCls(activeTab === "manual-changes")} onClick={() => handleNav("manual-changes")}><span className="truncate sb-label">Manual changes</span></Button>
                </div>
              )}
            </div>
          )}

          {isAdmin && <Button title="Announcements" variant={activeTab === "announcements" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("announcements")}><Megaphone className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Announcements</span></Button>}

          <div>
            <GroupHeader id="settings" icon={<Settings className="mr-3 h-4 w-4 shrink-0" />} label="Settings" />
            {isGroupOpen("settings") && (
              <div className="mt-1 space-y-1">
                {/* Staff: "My account" (profile, password, two-step sign-in, sign-ins, e-mails). Members keep "My Profile". */}
                <Button title={isStaffUser ? "My account" : "My Profile"} variant={activeTab === "profile" ? "default" : "ghost"} className={childCls(activeTab === "profile")} onClick={() => handleNav("profile")}><span className="truncate sb-label">{isStaffUser ? "My account" : "My Profile"}</span></Button>
                {isAdmin && <Button title="Organisation settings" variant={activeTab === "settings" ? "default" : "ghost"} className={childCls(activeTab === "settings")} onClick={() => handleNav("settings")}><span className="truncate sb-label">Organisation settings</span></Button>}
                {isAdmin && <Button title="Membership tiers" variant={activeTab === "subscription" ? "default" : "ghost"} className={childCls(activeTab === "subscription")} onClick={() => handleNav("subscription")}><span className="truncate sb-label">Membership tiers</span></Button>}
              </div>
            )}
          </div>

          <Button title="Notifications" variant={activeTab === "notifications" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("notifications")}><Bell className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Notifications</span></Button>

          {certificate && canAccessMemberFeatures && <Button title="My Certificate" variant={activeTab === "certificate" ? "default" : "ghost"} className="w-full justify-start text-blue-600 font-bold" onClick={() => handleNav("certificate")}><Award className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">My Certificate</span></Button>}
        </div>
      </nav>
      <div className="sb-foot shrink-0 px-3 py-4 border-t border-gray-200 space-y-3">
        <Button variant="ghost" title={collapsed ? 'Expand menu' : 'Collapse menu'} className="hidden w-full justify-start text-gray-600 lg:flex" onClick={onToggleCollapse}>
          {collapsed ? <PanelLeftOpen className="mr-3 h-4 w-4 shrink-0" /> : <PanelLeftClose className="mr-3 h-4 w-4 shrink-0" />}<span className="truncate sb-label">Collapse menu</span>
        </Button>
        <div className="sb-user flex items-center gap-2">
          {/* One link to Settings > My Profile: avatar, name and role together. Logout stays a separate button. */}
          <Tooltip>
            <TooltipTrigger asChild>{profileLink}</TooltipTrigger>
            <TooltipContent side={collapsed ? 'right' : 'top'}>View profile</TooltipContent>
          </Tooltip>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>{logoutButton}</TooltipTrigger>
              <TooltipContent side="right">Logout</TooltipContent>
            </Tooltip>
          ) : logoutButton}
        </div>
      </div>
    </div>
  );
};
