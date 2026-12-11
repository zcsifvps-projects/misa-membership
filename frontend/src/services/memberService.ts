// Using native fetch instead of axios to avoid dependency issues
import { 
  User, 
  RegistrationApplication, 
  Document, 
  Subscription,
  Payment,
  MembershipTier,
  MembershipStatus,
  RegistrationStatus,
  DocumentType,
  MemberStats,
  MobileMoneyCollectionRequest,
  MobileMoneyCollectionResult,
  MobileMoneyProviderResponse,
  InstitutionEligibility,
  Announcement,
  AnalyticsRecentActivity,
  StaffPayment,
  PaymentSummary,
  PaymentMemberMatch,
  ManualChange,
  FinanceAccount,
  PaymentsModeInfo,
  PaymentDue,
  PageResult,
  DashboardActivity,
  OrgSettings,
  NotifySettings,
  SignInEvent, PaymentAccountPublic, PaymentAccountAdmin, PaymentAccountInput } from '@/types';

export interface MemberListParams {
  q?: string;
  status?: string;
  tier?: string;
  category?: string;
  province?: string;
  district?: string;
  sort?: 'newest' | 'oldest' | 'name';
}

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

function getToken(): string | null {
  try {
    return localStorage.getItem('authToken');
  } catch {
    return null;
  }
}

async function fetchJson<T = any>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const authHeader: Record<string, string> = token ? { 'Authorization': `Bearer ${token}` } : {};
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...authHeader,
      ...options.headers,
    },
  });
  if (response.status === 401) {
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    window.location.href = '/login';
    throw new Error('Session expired. Please log in again.');
  }
  if (!response.ok) {
    let message = `HTTP error! status: ${response.status}`;
    try {
      const errorBody = await response.json();
      if (errorBody?.error) {
        message = String(errorBody.error);
        if (errorBody?.activeUntil) {
          message += ` (active until ${new Date(errorBody.activeUntil).toLocaleDateString()})`;
        }
      }
    } catch {
      // ignore JSON parse errors for non-JSON error bodies
    }
    throw new Error(message);
  }
  return response.json();
}

class MemberService {
  private static instance: MemberService;

  static getInstance(): MemberService {
    if (!MemberService.instance) {
      MemberService.instance = new MemberService();
    }
    return MemberService.instance;
  }

  private constructor() {}

  // Registration Applications
  // `status` is one status, or a comma separated list such as 'submitted,under_review'.
  async getRegistrationApplications(status?: RegistrationStatus | string): Promise<RegistrationApplication[]> {
    const url = new URL(`${API_BASE}/applications`, window.location.origin);
    if (status) url.searchParams.append('status', status);
    return fetchJson(url.toString());
  }

  /** One page of applications (server-side paging). `sort: 'oldest'` = first submitted first. */
  async getRegistrationApplicationsPage(params: { status?: string; q?: string; sort?: 'newest' | 'oldest'; page: number; pageSize: number }): Promise<PageResult<RegistrationApplication>> {
    return fetchJson(this.listQuery('applications', params));
  }

  // Builds /api/<path>?a=b, leaving out empty values and 'all'.
  private listQuery(path: string, params: object): string {
    const url = new URL(`${API_BASE}/${path}`, window.location.origin);
    Object.entries(params as Record<string, unknown>).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '' || v === 'all') return;
      url.searchParams.set(k, String(v));
    });
    return url.toString();
  }

  async getRegistrationApplication(id: string): Promise<RegistrationApplication | null> {
    try {
      return await fetchJson(`${API_BASE}/applications/${id}`);
    } catch {
      return null;
    }
  }

  async createRegistrationApplication(application: Omit<RegistrationApplication, 'id' | 'submittedAt'>): Promise<RegistrationApplication> {
    return fetchJson(`${API_BASE}/applications`, {
      method: 'POST',
      body: JSON.stringify(application),
    });
  }

  async updateRegistrationApplication(id: string, updates: Partial<RegistrationApplication>): Promise<RegistrationApplication | null> {
    try {
      return await fetchJson(`${API_BASE}/applications/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    } catch {
      return null;
    }
  }

  async approveRegistrationApplication(id: string, notes?: string): Promise<RegistrationApplication | null> {
    const data = await fetchJson(`${API_BASE}/applications/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ notes }), // the approving admin is taken from the session on the server
    });
    return data.application;
  }

  async rejectRegistrationApplication(id: string, rejectionReason: string, notes?: string): Promise<RegistrationApplication | null> {
    return fetchJson(`${API_BASE}/applications/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ rejectionReason, notes }),
    });
  }

  async getDocumentLinks(ids: string[]): Promise<Record<string, string>> {
    return fetchJson(`${API_BASE}/documents/links`, { method: 'POST', body: JSON.stringify({ ids }) });
  }

  async getDraftReminderStatus(): Promise<{ eligible: number; emailConfigured: boolean; cooldownDays: number }> {
    return fetchJson(`${API_BASE}/admin/draft-reminders`, { method: 'GET' });
  }

  async sendDraftReminders(limit = 100): Promise<{ attempted: number; sent: number; failed: number; remaining: number }> {
    return fetchJson(`${API_BASE}/admin/draft-reminders`, { method: 'POST', body: JSON.stringify({ limit }) });
  }

  async getMyApplication(): Promise<any | null> {
    try {
      return await fetchJson(`${API_BASE}/applications/mine`, { method: 'GET' });
    } catch {
      return null;
    }
  }

  async setApplicationUnderReview(id: string): Promise<RegistrationApplication | null> {
    return fetchJson(`${API_BASE}/applications/${id}/under-review`, { method: 'POST' });
  }

  async requestAdditionalInfo(id: string, notes: string): Promise<RegistrationApplication | null> {
    return fetchJson(`${API_BASE}/applications/${id}/request-info`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  async reactivateRegistrationApplication(id: string, notes?: string): Promise<RegistrationApplication | null> {
    return fetchJson(`${API_BASE}/applications/${id}/reactivate`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
    });
  }

  // Member Management
  async getMembers(): Promise<User[]> {
    return fetchJson(`${API_BASE}/members`);
  }

  /** One page of the Member Directory (server-side paging, search and filters). */
  async getMembersPage(params: MemberListParams & { page: number; pageSize: number }): Promise<PageResult<User>> {
    return fetchJson(this.listQuery('members', params));
  }

  /** Every member matching the filters, unpaged (used by Export CSV). */
  async getMembersFiltered(params: MemberListParams): Promise<User[]> {
    return fetchJson(this.listQuery('members', params));
  }

  async createMember(memberData: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    return fetchJson(`${API_BASE}/members`, {
      method: 'POST',
      body: JSON.stringify(memberData),
    });
  }

  async getMemberById(userId: string): Promise<User | null> {
    try {
      return await fetchJson(`${API_BASE}/members/${userId}`);
    } catch {
      return null;
    }
  }

  async updateMemberProfile(userId: string, updates: Partial<User>): Promise<User> {
    // Let errors propagate so the UI can show a real failure instead of a false success.
    return await fetchJson(`${API_BASE}/members/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }

  async updateAssociate(userId: string, isAssociate: boolean): Promise<boolean> {
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`/api/members/${userId}/associate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ isAssociate }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async deleteMember(userId: string): Promise<boolean> {
    const result = await fetchJson<{ success: boolean }>(`${API_BASE}/members/${userId}`, {
      method: 'DELETE',
    });
    return result.success;
  }

  // Subscription Management
  async getCurrentSubscription(userId: string): Promise<Subscription | null> {
    try {
      const url = new URL(`${API_BASE}/subscriptions/current`, window.location.origin);
      url.searchParams.append('userId', userId);
      return await fetchJson(url.toString());
    } catch {
      return null;
    }
  }

  async getInstitutionEligibility(userId: string): Promise<InstitutionEligibility | null> {
    try {
      const url = new URL(`${API_BASE}/subscriptions/institution-eligibility`, window.location.origin);
      url.searchParams.append('userId', userId);
      return await fetchJson(url.toString());
    } catch {
      return null;
    }
  }

  async forgotPassword(email: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async resetPassword(token: string, password: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      if (res.ok) return { ok: true };
      const body = await res.json().catch(() => ({}));
      return { ok: false, error: body.error || 'Reset failed' };
    } catch {
      return { ok: false, error: 'Network error' };
    }
  }

  async updateValidity(userId: string, endDate: string, reason: string, tier?: string): Promise<boolean> {
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch(`/api/subscriptions/${userId}/validity`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ endDate, reason, tier }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async createSubscription(subscriptionData: {
    userId: string;
    tier: MembershipTier;
    amount: number;
    billingPeriod: 'monthly' | 'yearly';
    paymentMethod?: string;
    category?: string;
    /** Why the membership is being changed without a payment (required by the server, shown under Manual changes). */
    reason: string;
  }): Promise<Subscription> {
    // Errors propagate so callers can show the real failure (no more false "success" toasts).
    return await fetchJson(`${API_BASE}/subscriptions`, {
      method: 'POST',
      body: JSON.stringify(subscriptionData),
    });
  }

  async activateSubscriptionFromMobileMoney(data: {
    userId: string;
    tier: MembershipTier;
    billingPeriod: 'monthly' | 'yearly';
    referenceId: string;
  }): Promise<Subscription | null> {
    try {
      return await fetchJson(`${API_BASE}/subscriptions/activate-from-payment`, {
        method: 'POST',
        body: JSON.stringify(data),
      });
    } catch {
      return null;
    }
  }

  async getPayments(userId?: string, status?: string): Promise<Payment[]> {
    try {
      const url = new URL(`${API_BASE}/payments`, window.location.origin);
      if (userId) url.searchParams.append('userId', userId);
      if (status) url.searchParams.append('status', status);
      return await fetchJson(url.toString());
    } catch {
      return [];
    }
  }

  // ── Staff payments (finance records and confirms; admin reads, cancels and manages) ──
  // Unlike getPayments these throw, so the screen can show "could not load" instead of an empty list.
  private paymentQuery(params: Record<string, string | undefined>): string {
    const url = new URL(`${API_BASE}/payments`, window.location.origin);
    Object.entries(params).forEach(([k, v]) => { if (v) url.searchParams.set(k, v); });
    return url.toString();
  }
  async getStaffPayments(params: Record<string, string | undefined> = {}): Promise<StaffPayment[]> {
    return await fetchJson(this.paymentQuery(params));
  }
  async getStaffPaymentsPage(params: Record<string, string | undefined>, page: number, pageSize: number): Promise<PageResult<StaffPayment>> {
    return await fetchJson(this.paymentQuery({ ...params, page: String(page), pageSize: String(pageSize) }));
  }
  async getPaymentSummary(): Promise<PaymentSummary> {
    return await fetchJson(`${API_BASE}/payments/summary`);
  }
  async searchPaymentMembers(q: string): Promise<PaymentMemberMatch[]> {
    return await fetchJson(`${API_BASE}/payments/member-search?q=${encodeURIComponent(q)}`);
  }
  async recordPayment(body: {
    userId: string; kind: 'registration' | 'renewal'; amount: number; receivedAt: string; method: string;
    methodDetail?: string; reference: string; payerName?: string; note?: string;
  }): Promise<{ payment: StaffPayment; membershipHeld: boolean; overpaidBy: number }> {
    return await fetchJson(`${API_BASE}/payments/record`, { method: 'POST', body: JSON.stringify(body) });
  }
  async confirmPayment(id: string): Promise<{ payment: StaffPayment; alreadyConfirmed: boolean; membershipHeld: boolean }> {
    return await fetchJson(`${API_BASE}/payments/${encodeURIComponent(id)}/confirm`, { method: 'POST', body: '{}' });
  }
  async rejectPayment(id: string, reason: string): Promise<void> {
    await fetchJson(`${API_BASE}/payments/${encodeURIComponent(id)}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });
  }
  async cancelPayment(id: string, reason: string): Promise<{ membershipUnchanged: boolean }> {
    return await fetchJson(`${API_BASE}/payments/${encodeURIComponent(id)}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) });
  }
  async downloadPaymentsCsv(params: Record<string, string | undefined> = {}): Promise<Blob> {
    const url = new URL(`${API_BASE}/payments/export`, window.location.origin);
    Object.entries(params).forEach(([k, v]) => { if (v) url.searchParams.set(k, v); });
    const token = getToken();
    const res = await fetch(url.toString(), { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) throw new Error('The export could not be created.');
    return await res.blob();
  }
  async getPaymentsMode(): Promise<PaymentsModeInfo> {
    return await fetchJson(`${API_BASE}/payments/mode`);
  }
  /** Admin only. Changing the mode needs a reason; the instructions can be saved on their own. */
  async updatePaymentsMode(body: { mode?: 'manual' | 'online' | 'both'; instructions?: string; reason?: string }): Promise<PaymentsModeInfo> {
    return await fetchJson(`${API_BASE}/config/payments`, { method: 'PUT', body: JSON.stringify(body) });
  }
  async getPaymentDue(): Promise<PaymentDue> {
    return await fetchJson(`${API_BASE}/payments/due`);
  }
  /** The payment methods MISA has switched on (bank accounts, mobile-money numbers), in the administrator's order. */
  async getPaymentAccounts(): Promise<PaymentAccountPublic[]> {
    return await fetchJson(`${API_BASE}/payments/accounts`);
  }
  /** Admin: every payment method, including hidden ones. */
  async getPaymentAccountsAdmin(): Promise<{ accounts: PaymentAccountAdmin[]; max: number }> {
    return await fetchJson(`${API_BASE}/config/payment-accounts`);
  }
  async createPaymentAccount(body: PaymentAccountInput): Promise<PaymentAccountAdmin> {
    return await fetchJson(`${API_BASE}/config/payment-accounts`, { method: 'POST', body: JSON.stringify(body) });
  }
  async updatePaymentAccount(id: string, body: PaymentAccountInput): Promise<PaymentAccountAdmin> {
    return await fetchJson(`${API_BASE}/config/payment-accounts/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(body) });
  }
  async deletePaymentAccount(id: string): Promise<void> {
    await fetchJson(`${API_BASE}/config/payment-accounts/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
  async reorderPaymentAccounts(ids: string[]): Promise<{ accounts: PaymentAccountAdmin[] }> {
    return await fetchJson(`${API_BASE}/config/payment-accounts/order`, { method: 'PUT', body: JSON.stringify({ ids }) });
  }
  async setPaymentAccountLogo(id: string, dataUrl: string): Promise<PaymentAccountAdmin> {
    return await fetchJson(`${API_BASE}/config/payment-accounts/${encodeURIComponent(id)}/logo`, { method: 'PUT', body: JSON.stringify({ dataUrl }) });
  }
  async removePaymentAccountLogo(id: string): Promise<PaymentAccountAdmin> {
    return await fetchJson(`${API_BASE}/config/payment-accounts/${encodeURIComponent(id)}/logo`, { method: 'DELETE' });
  }
  /** Member: "I've paid" with proof of payment (multipart: the proof file is required). */
  async reportPayment(body: { amount: number; receivedAt: string; method?: string; accountId?: string; methodDetail?: string; reference: string; payerName?: string; amountReason?: string }, proof: File): Promise<{ id: string }> {
    const form = new FormData();
    form.append('file', proof);
    form.append('amount', String(body.amount));
    form.append('receivedAt', body.receivedAt);
    if (body.method) form.append('method', body.method);
    if (body.accountId) form.append('accountId', body.accountId);
    if (body.amountReason) form.append('amountReason', body.amountReason);
    form.append('reference', body.reference);
    if (body.methodDetail) form.append('methodDetail', body.methodDetail);
    if (body.payerName) form.append('payerName', body.payerName);
    const token = getToken();
    const res = await fetch(`${API_BASE}/payments/report`, { method: 'POST', body: form, headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (res.status === 401) { localStorage.removeItem('authToken'); localStorage.removeItem('currentUser'); window.location.href = '/login'; throw new Error('Session expired. Please log in again.'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || 'The payment could not be reported.');
    return data;
  }
  async getManualChanges(): Promise<ManualChange[]> {
    return await fetchJson(`${API_BASE}/payments/manual-changes`);
  }
  async getFinanceAccounts(): Promise<FinanceAccount[]> {
    return await fetchJson(`${API_BASE}/finance-accounts`);
  }
  async createFinanceAccount(body: { email: string; firstName: string; lastName: string }): Promise<{ inviteSent: boolean }> {
    return await fetchJson(`${API_BASE}/finance-accounts`, { method: 'POST', body: JSON.stringify(body) });
  }
  async deactivateFinanceAccount(id: string, reason: string): Promise<void> {
    await fetchJson(`${API_BASE}/finance-accounts/${encodeURIComponent(id)}/deactivate`, { method: 'POST', body: JSON.stringify({ reason }) });
  }
  async reactivateFinanceAccount(id: string): Promise<void> {
    await fetchJson(`${API_BASE}/finance-accounts/${encodeURIComponent(id)}/reactivate`, { method: 'POST' });
  }
  async resendFinanceInvite(id: string): Promise<void> {
    await fetchJson(`${API_BASE}/finance-accounts/${encodeURIComponent(id)}/resend-invite`, { method: 'POST' });
  }

  // ── Settings ──
  async getOrgSettings(): Promise<OrgSettings> {
    return fetchJson(`${API_BASE}/config/org`);
  }
  async updateOrgSettings(changes: Partial<OrgSettings>): Promise<OrgSettings> {
    return fetchJson(`${API_BASE}/config/org`, { method: 'PUT', body: JSON.stringify(changes) });
  }
  async getMySignIns(): Promise<SignInEvent[]> {
    return fetchJson(`${API_BASE}/me/security/sign-ins`);
  }
  /** Ends every other session and stores the fresh token for this browser. */
  async signOutOtherDevices(): Promise<void> {
    const r = await fetchJson(`${API_BASE}/me/security/sign-out-others`, { method: 'POST' }) as { token?: string };
    if (r?.token) { try { localStorage.setItem('authToken', r.token); } catch { /* storage blocked */ } }
  }
  async getNotifySettings(): Promise<NotifySettings> {
    return fetchJson(`${API_BASE}/me/notification-settings`);
  }
  async updateNotifySettings(changes: Partial<NotifySettings>): Promise<NotifySettings> {
    return fetchJson(`${API_BASE}/me/notification-settings`, { method: 'PUT', body: JSON.stringify(changes) });
  }

  async initiateMobileMoneyCollection(
    payload: MobileMoneyCollectionRequest
  ): Promise<MobileMoneyCollectionResult> {
    return fetchJson(`${API_BASE}/payments/mobile-money/initiate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async getMobileMoneyCollectionStatus(referenceId: string): Promise<{
    referenceId: string;
    status: Payment['status'];
    message?: string;
    provider: MobileMoneyProviderResponse;
  } | null> {
    try {
      const url = new URL(`${API_BASE}/payments/mobile-money/status`, window.location.origin);
      url.searchParams.append('referenceId', referenceId);
      return await fetchJson(url.toString());
    } catch {
      return null;
    }
  }

  async initiateCardPayment(payload: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    address?: string;
    membershipTier: string;
    cardNumber: string;
    expirationMonth: string;
    expirationYear: string;
    cvn: string;
  }): Promise<{ payment: Payment; redirectUrl: string; externalRef: string; amount: number; currency: string }> {
    return fetchJson(`${API_BASE}/payments/initiate-card`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  /**
   * Admin status change (suspend, reactivate, ...). The server records the reason in the audit log and takes
   * the administrator from the session, never from the browser.
   */
  async updateMembershipStatus(userId: string, newStatus: MembershipStatus, reason: string): Promise<User> {
    return fetchJson(`${API_BASE}/members/${encodeURIComponent(userId)}`, {
      method: 'PUT',
      body: JSON.stringify({ membershipStatus: newStatus, statusReason: reason }),
    });
  }


  // Document Management
  async uploadDocument(userId: string, file: File, type: DocumentType): Promise<Document> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('userId', userId);
    formData.append('type', type);
    formData.append('name', file.name);

    const response = await fetch(`${API_BASE}/documents/upload`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err?.error || 'Upload failed');
    }
    return response.json();
  }

  async getDocuments(userId: string): Promise<Document[]> {
    try {
      const url = new URL(`${API_BASE}/documents`, window.location.origin);
      url.searchParams.append('userId', userId);
      return await fetchJson(url.toString());
    } catch {
      return [];
    }
  }

  async verifyDocument(id: string, verifiedBy: string): Promise<Document | null> {
    try {
      return await fetchJson(`${API_BASE}/documents/${id}/verify`, {
        method: 'POST',
        body: JSON.stringify({ verifiedBy }),
      });
    } catch {
      return null;
    }
  }

  async rejectDocument(id: string, rejectionReason: string): Promise<Document | null> {
    try {
      return await fetchJson(`${API_BASE}/documents/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ rejectionReason }),
      });
    } catch {
      return null;
    }
  }

  async deleteDocument(id: string): Promise<boolean> {
    try {
      const result = await fetchJson<{ success: boolean }>(`${API_BASE}/documents/${id}`, {
        method: 'DELETE',
      });
      return result.success;
    } catch {
      return false;
    }
  }

  // Certificate Management
  async issueCertificate(userId: string): Promise<Document> {
    return fetchJson(`${API_BASE}/certificates/issue`, {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  }

  async getCertificate(userId: string): Promise<Document | null> {
    try {
      const url = new URL(`${API_BASE}/certificates/current`, window.location.origin);
      url.searchParams.append('userId', userId);
      return await fetchJson(url.toString());
    } catch {
      return null;
    }
  }

  // Member Statistics

  async getMembershipConfig(): Promise<any[]> {
    return fetchJson('/api/membership-config');
  }

  async updateMembershipTierConfig(tier: string, data: { name?: string; price?: number; billingPeriod?: string; features?: string[]; isActive?: boolean }): Promise<any> {
    return fetchJson(`/api/membership-config/${tier}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  async createMembershipTierConfig(data: { tier: string; name: string; price: number; billingPeriod?: string; features?: string[] }): Promise<any> {
    return fetchJson('/api/membership-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
  }

  async deleteMembershipTierConfig(tier: string): Promise<any> {
    return fetchJson(`/api/membership-config/${tier}`, { method: 'DELETE' });
  }

  async assignMemberTier(userId: string, tier: string): Promise<any> {
    return fetchJson(`/api/members/${userId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ membershipTier: tier })
    });
  }

  async getMemberStats(): Promise<MemberStats> {
    return fetchJson(`${API_BASE}/stats`);
  }

  /** Overview Recent Activity: newest approvals and confirmed payments, merged. */
  async getDashboardActivity(limit = 4): Promise<DashboardActivity[]> {
    return fetchJson(`${API_BASE}/dashboard/recent-activity?limit=${limit}`);
  }

  async getRecentActivity(limit: number = 10): Promise<AnalyticsRecentActivity[]> {
    const url = new URL(`${API_BASE}/analytics/recent-activity`, window.location.origin);
    url.searchParams.append('limit', String(limit));
    return fetchJson(url.toString());
  }

  // Utility Methods
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Document Validation
  validateDocumentType(file: File, allowedTypes: DocumentType[]): boolean {
    const allowedMimeTypes = this.getAllowedMimeTypes(allowedTypes);
    return allowedMimeTypes.includes(file.type);
  }

  private getAllowedMimeTypes(documentTypes: DocumentType[]): string[] {
    const mimeTypeMap: Record<DocumentType, string[]> = {
      id_proof: ['application/pdf', 'image/jpeg', 'image/png'],
      address_proof: ['application/pdf', 'image/jpeg', 'image/png'],
      income_proof: ['application/pdf', 'image/jpeg', 'image/png'],
      organization_proof: ['application/pdf', 'image/jpeg', 'image/png'],
      photo: ['image/jpeg', 'image/png'],
      payment_proof: ['application/pdf', 'image/jpeg', 'image/png'],
      certificate: ['application/pdf'],
      passport_photo: ['image/jpeg', 'image/png'],
      cv_resume: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      recommendation_letter: ['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      other: ['application/pdf', 'image/jpeg', 'image/png', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    };

    const allowedTypes = new Set<string>();
    documentTypes.forEach(type => {
      mimeTypeMap[type].forEach(mimeType => allowedTypes.add(mimeType));
    });

    return Array.from(allowedTypes);
  }

  // Announcements
  async getAnnouncements(target?: string, userId?: string): Promise<Announcement[]> {
    const url = new URL(`${API_BASE}/announcements`, window.location.origin);
    if (target) url.searchParams.append('target', target);
    if (userId) url.searchParams.append('userId', userId);
    return fetchJson(url.toString());
  }

  async createAnnouncement(data: { 
    title: string; 
    content: string; 
    target: Announcement['target']; 
    senderId: string;
    recipientIds?: string[];
  }): Promise<Announcement & { emailed?: number; skippedNoConsent?: number }> {
    return fetchJson(`${API_BASE}/announcements`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async deleteAnnouncement(id: string): Promise<{ success: boolean }> {
    return fetchJson(`${API_BASE}/announcements/${id}`, {
      method: 'DELETE',
    });
  }
}

export const memberService = MemberService.getInstance();
