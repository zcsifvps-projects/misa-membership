import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  LayoutDashboard, Users, CreditCard, BarChart3, Database,
  FileText, Bell, User as UserIcon, Award, LogOut, UserCheck,
  Megaphone, ClipboardList, X, Settings, ChevronDown, Server, Coins, PanelLeftClose, PanelLeftOpen,
} from 'lucide-react';
import { Document } from '@/types';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isAdmin: boolean;
  canAccessMemberFeatures: boolean;
  hasPermission: (p: string) => boolean;
  certificate: Document | null;
  logout: () => void;
  registrationStatus?: string;
  isOpen?: boolean;
  onClose?: () => void;
  /** Desktop only: shrink the menu to a narrow icon rail. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar = ({ activeTab, setActiveTab, isAdmin, canAccessMemberFeatures, hasPermission, certificate, logout, registrationStatus, isOpen = false, onClose, collapsed = false, onToggleCollapse }: SidebarProps) => {
  const handleNav = (tab: string) => { setActiveTab(tab); onClose?.(); };

  const groupFor: Record<string, string> = {
    members: 'members', approvals: 'members',
    backup: 'system', audit: 'system',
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
      <div className="sb-head p-6 border-b border-gray-200 relative">
        <button className="absolute top-3 right-3 lg:hidden text-gray-400 hover:text-gray-600" onClick={onClose}><X className="h-5 w-5" /></button>
        <div className="flex flex-col items-center justify-center gap-2">
          <img src="/misa-logo.png" alt="MISA Zambia Logo" className="sb-logo w-16 h-16 object-contain" />
          <div className="sb-brand-text text-center">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">MISA Zambia</h1>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">Management System</p>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-4 overflow-y-auto">
        <div className="space-y-1">
          <Button title="Overview" variant={activeTab === "overview" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("overview")}><LayoutDashboard className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Overview</span></Button>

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

          {!isAdmin && <Button title="Subscription" variant={activeTab === "subscription" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("subscription")}><CreditCard className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Subscription</span></Button>}

          {!isAdmin && (!registrationStatus || registrationStatus === "draft" || registrationStatus === "requires_info") && <Button title="Submit KYC" variant={activeTab === "kyc" ? "default" : "ghost"} className="w-full justify-start text-amber-700 hover:text-amber-800 font-semibold" onClick={() => handleNav("kyc")}><ClipboardList className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Submit KYC</span></Button>}

          {isAdmin && <Button title="Analytics" variant={activeTab === "analytics" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("analytics")}><BarChart3 className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Analytics</span></Button>}
          {isAdmin && <Button title="Payments" variant={activeTab === "payments" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("payments")}><Coins className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Payments</span></Button>}

          {isAdmin && (hasPermission("system:backup") || hasPermission("audit:read")) && (
            <div>
              <GroupHeader id="system" icon={<Server className="mr-3 h-4 w-4 shrink-0" />} label="System" />
              {isGroupOpen("system") && (
                <div className="mt-1 space-y-1">
                  {hasPermission("system:backup") && <Button title="Backup &amp; DR" variant={activeTab === "backup" ? "default" : "ghost"} className={childCls(activeTab === "backup")} onClick={() => handleNav("backup")}><span className="truncate sb-label">Backup &amp; DR</span></Button>}
                  {hasPermission("audit:read") && <Button title="Audit Logs" variant={activeTab === "audit" ? "default" : "ghost"} className={childCls(activeTab === "audit")} onClick={() => handleNav("audit")}><span className="truncate sb-label">Audit Logs</span></Button>}
                </div>
              )}
            </div>
          )}

          {isAdmin && <Button title="Announcements" variant={activeTab === "announcements" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("announcements")}><Megaphone className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Announcements</span></Button>}

          <div>
            <GroupHeader id="settings" icon={<Settings className="mr-3 h-4 w-4 shrink-0" />} label="Settings" />
            {isGroupOpen("settings") && (
              <div className="mt-1 space-y-1">
                <Button title="My Profile" variant={activeTab === "profile" ? "default" : "ghost"} className={childCls(activeTab === "profile")} onClick={() => handleNav("profile")}><span className="truncate sb-label">My Profile</span></Button>
                {isAdmin && <Button title="Membership Tiers" variant={activeTab === "subscription" ? "default" : "ghost"} className={childCls(activeTab === "subscription")} onClick={() => handleNav("subscription")}><span className="truncate sb-label">Membership Tiers</span></Button>}
                {isAdmin && <Button title="Certificate" variant={activeTab === "settings" ? "default" : "ghost"} className={childCls(activeTab === "settings")} onClick={() => handleNav("settings")}><span className="truncate sb-label">Certificate</span></Button>}
              </div>
            )}
          </div>

          <Button title="Notifications" variant={activeTab === "notifications" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("notifications")}><Bell className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Notifications</span></Button>

          {certificate && canAccessMemberFeatures && <Button title="My Certificate" variant={activeTab === "certificate" ? "default" : "ghost"} className="w-full justify-start text-blue-600 font-bold" onClick={() => handleNav("certificate")}><Award className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">My Certificate</span></Button>}
        </div>
      </nav>
      <div className="sb-foot p-4 border-t border-gray-200 space-y-1">
        <Button variant="ghost" title={collapsed ? 'Expand menu' : 'Collapse menu'} className="hidden w-full justify-start text-gray-600 lg:flex" onClick={onToggleCollapse}>
          {collapsed ? <PanelLeftOpen className="mr-3 h-4 w-4 shrink-0" /> : <PanelLeftClose className="mr-3 h-4 w-4 shrink-0" />}<span className="truncate sb-label">Collapse menu</span>
        </Button>
        <Button title="Logout" variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50" onClick={logout}><LogOut className="mr-3 h-4 w-4 shrink-0" /><span className="truncate sb-label">Logout</span></Button>
      </div>
    </div>
  );
};
