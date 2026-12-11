export type UserRole = 'admin' | 'member' | 'guest' | 'finance';

export type MembershipStatus = 'pending' | 'active' | 'inactive' | 'suspended' | 'expired';

export type MembershipTier = 'bronze' | 'silver' | 'gold' | 'student' | 'institutional' | 'associate';

export type MembershipCategory = 'individual' | 'student' | 'institutional';

export type RegistrationStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'requires_info';

export type DocumentType = 'id_proof' | 'address_proof' | 'income_proof' | 'organization_proof' | 'photo' | 'payment_proof' | 'certificate' | 'passport_photo' | 'cv_resume' | 'recommendation_letter' | 'other';

export type DocumentStatus = 'pending' | 'verified' | 'rejected' | 'expired';

export type LifecycleEvent = 'registered' | 'approved' | 'activated' | 'upgraded' | 'downgraded' | 'suspended' | 'reactivated' | 'expired' | 'cancelled';
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export type Permission =
  // User Management
  | 'users:read'
  | 'users:create'
  | 'users:update'
  | 'users:delete'
  | 'users:approve'
  // Member Management
  | 'members:read'
  | 'members:create'
  | 'members:update'
  | 'members:delete'
  | 'members:approve'
  // Subscription Management
  | 'subscriptions:read'
  | 'subscriptions:create'
  | 'subscriptions:update'
  | 'subscriptions:delete'
  | 'subscriptions:upgrade'
  // Analytics & Reports
  | 'analytics:read'
  | 'analytics:export'
  | 'reports:read'
  | 'reports:generate'
  // System Management
  | 'system:read'
  | 'system:update'
  | 'system:backup'
  | 'system:restore'
  | 'system:monitor'
  // Audit & Logs
  | 'audit:read'
  | 'audit:export'
  | 'logs:read'
  | 'logs:generate'
  // Settings
  | 'settings:read'
  | 'settings:update'
  | 'settings:manage';

export interface RolePermissions {
  role: UserRole;
  permissions: Permission[];
  description: string;
}

export interface User {
  /** Staff only (from /api/auth/me): two-step sign-in is on / must be turned on before using the dashboard. */
  twoFactorEnabled?: boolean;
  twoFactorSetupRequired?: boolean;
  id: string;
  currentValidUntil?: string | null;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  permissions?: Permission[];
  membershipStatus: MembershipStatus;
  membershipTier: MembershipTier;
  memberNumber?: string;
  isAssociate?: boolean;
  province?: string;
  district?: string;
  membershipCategory?: MembershipCategory;
  avatar?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  postalCode?: string;
  dateOfBirth?: string;
  organization?: string;
  jobTitle?: string;
  bio?: string;
  createdAt: string;
  updatedAt: string;
  lastLogin?: string;
  registrationStatus?: RegistrationStatus;
  registrationDate?: string;
  approvalDate?: string;
  approvedBy?: string;
  rejectionReason?: string;
  
  // Revised Journey Fields
  applicationType?: 'new' | 'renewal' | 'update';
  membershipYear?: string;
  preferredCommunication?: 'email' | 'sms' | 'both';
  consentDataProcessing?: boolean;
  consentCommunication?: boolean;
  paymentMethod?: string;
  paymentReference?: string;
  paymentAmount?: number;
  paymentDate?: string;
  paymentVerificationStatus?: 'pending' | 'verified' | 'rejected';
  reviewerName?: string;
  reviewDate?: string;
  previousMemberNumber?: string;
  
  // Individual specific fields
  gender?: string;
  nrcNumber?: string;
  professionalQualifications?: string;
  currentEmployer?: string;
  employerAddress?: string;
  dutyStation?: string;
  areasOfSpecialization?: string;
  supervisorName?: string;
  supervisorPosition?: string;
  supervisorPhone?: string;
  supervisorLandline?: string;
  supervisorEmail?: string;
  employmentStatus?: 'employed' | 'freelance';
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  supervisorVerificationStatus?: 'pending' | 'verified';
  
  // Institutional specific fields
  dateOfEstablishment?: string;
  location?: string;
  areaOfCoverage?: string;
  languagesUsed?: string;
  ownership?: string;
  organizationType?: string;
  postalAddress?: string;
  landline?: string;
  fax?: string;
  contactPerson?: string;
  contactPersonPosition?: string;
  registrationNumber?: string;
  website?: string;
  socialMediaHandles?: string;
  secondaryContactName?: string;
  secondaryContactPhone?: string;
  secondaryContactEmail?: string;
  mediaPlatformType?: string;
  numberOfStaff?: number;
}

export interface RegistrationApplication {
  id: string;
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  address?: string;
  city?: string;
  country?: string;
  postalCode?: string;
  organization?: string;
  jobTitle?: string;
  membershipCategory: MembershipCategory;
  membershipTier: MembershipTier;
  memberNumber?: string;
  isAssociate?: boolean;
  status: RegistrationStatus;
  documents: Document[];
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  rejectionReason?: string;
  notes?: string;
  
  // Revised Journey Fields
  applicationType: 'new' | 'renewal' | 'update';
  membershipYear?: string;
  preferredCommunication?: 'email' | 'sms' | 'both';
  consentDataProcessing?: boolean;
  consentCommunication?: boolean;
  paymentMethod?: string;
  paymentReference?: string;
  paymentAmount?: number;
  paymentDate?: string;
  paymentVerificationStatus?: 'pending' | 'verified' | 'rejected';
  reviewerName?: string;
  reviewDate?: string;
  previousMemberNumber?: string;
  
  // Individual specific fields
  gender?: string;
  nrcNumber?: string;
  professionalQualifications?: string;
  currentEmployer?: string;
  employerAddress?: string;
  dutyStation?: string;
  areasOfSpecialization?: string;
  supervisorName?: string;
  supervisorPosition?: string;
  supervisorPhone?: string;
  supervisorLandline?: string;
  supervisorEmail?: string;
  employmentStatus?: 'employed' | 'freelance';
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  supervisorVerificationStatus?: 'pending' | 'verified';
  
  // Institutional specific fields
  dateOfEstablishment?: string;
  location?: string;
  areaOfCoverage?: string;
  languagesUsed?: string;
  ownership?: string;
  organizationType?: string;
  postalAddress?: string;
  landline?: string;
  fax?: string;
  contactPerson?: string;
  contactPersonPosition?: string;
  registrationNumber?: string;
  website?: string;
  socialMediaHandles?: string;
  secondaryContactName?: string;
  secondaryContactPhone?: string;
  secondaryContactEmail?: string;
  mediaPlatformType?: string;
  numberOfStaff?: number;
  province?: string;
  district?: string;
  expectedGraduation?: string;
}

export interface Document {
  id: string;
  userId: string;
  type: DocumentType;
  name: string;
  fileName: string;
  fileSize: number;
  fileSizeFormatted: string;
  mimeType: string;
  url: string;
  status: DocumentStatus;
  uploadedAt: string;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  expiresAt?: string;
}

export interface MembershipLifecycle {
  id: string;
  userId: string;
  event: LifecycleEvent;
  previousStatus?: MembershipStatus;
  newStatus: MembershipStatus;
  previousTier?: MembershipTier;
  newTier?: MembershipTier;
  reason?: string;
  performedBy: string;
  performedByRole: UserRole;
  performedAt: string;
  metadata?: Record<string, JsonValue>;
}

export interface MembershipCategoryConfig {
  category: MembershipCategory;
  name: string;
  description: string;
  requirements: string[];
  benefits: string[];
  availableTiers: MembershipTier[];
  requiresDocuments: boolean;
  requiredDocuments: DocumentType[];
  approvalRequired: boolean;
}

export interface Subscription {
  id: string;
  userId: string;
  tier: MembershipTier;
  status: 'active' | 'cancelled' | 'past_due' | 'trial';
  startDate: string;
  endDate: string;
  autoRenew: boolean;
  amount: number;
  currency: string;
}

export interface Payment {
  id: string;
  userId: string;
  subscriptionId?: string | null;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded' | 'reported' | 'rejected' | 'cancelled';
  paymentMethod: string;
  source?: 'online' | 'manual';
  kind?: 'registration' | 'renewal' | null;
  reference?: string | null;
  receiptNumber?: string | null;
  rejectedReason?: string | null;
  receivedAt?: string | null;
  transactionId?: string;
  createdAt: string;
  description: string;
  /** Bank or network, e.g. "Zanaco" or "Airtel Money". */
  methodDetail?: string | null;
  reportedAt?: string | null;
  confirmedAt?: string | null;
  rejectedAt?: string | null;
}

/** A payment as staff (admin or finance) see it in the Payments tab. */
export interface StaffPayment {
  id: string;
  userId: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  methodDetail?: string | null;
  source: 'online' | 'manual';
  kind?: 'registration' | 'renewal' | null;
  reference?: string | null;
  transactionId?: string | null;
  payerName?: string | null;
  note?: string | null;
  receivedAt?: string | null;
  createdAt: string;
  reportedAt?: string | null;
  receiptNumber?: string | null;
  proofDocumentId?: string | null;
  proofMimeType?: string | null;
  feeDue?: number | null;
  overpaidBy?: number | null;
  rejectedReason?: string | null;
  cancelReason?: string | null;
  cancelledAt?: string | null;
  recordedByName?: string | null;
  confirmedByName?: string | null;
  rejectedByName?: string | null;
  cancelledByName?: string | null;
  user?: { firstName?: string; lastName?: string; email?: string; memberNumber?: string | null } | null;
}

export interface PaymentsModeInfo {
  mode: 'manual' | 'online' | 'both';
  rules: { primePayAllowed: boolean; memberReportAllowed: boolean; financeRecordAllowed: boolean; financeReviewAllowed: boolean };
  instructions: string;
  primePayConfigured?: boolean;
}

export interface PaymentDue {
  amountDue: number | null; kind: 'registration' | 'renewal'; isAssociate: boolean; membershipTier: string | null;
  memberNumber: string | null; canReport: boolean; openReports: number; maxOpenReports: number;
  /** End of the latest membership (null = never had one). Renewal opens renewalWindowDays before it; no grace period. */
  membershipEndDate?: string | null; renewalOpensAt?: string | null; renewalOpen?: boolean; membershipExpired?: boolean;
  daysLeft?: number | null; renewalWindowDays?: number;
  /** Decided on the server. Membership and payment status are separate (an expired membership can have a payment waiting). */
  membershipState?: MembershipState; paymentState?: PaymentState; paymentStateId?: string | null;
  /** What to write as the payment reference: the member number, or MISA-XXXXXXXX before there is one. */
  paymentReference?: string;
  /** End date once a payment made today is confirmed. */
  proposedEndDate?: string;
  applicationApproved?: boolean;
}

export type MembershipState = 'new' | 'active' | 'renewal_due' | 'expired';
export type PaymentState = 'not_submitted' | 'pending' | 'approved' | 'rejected';

/** Settings → Payments: where members send money. The method type is stored apart from the recipient. */
export type PaymentAccountType = 'bank' | 'airtel_money' | 'mtn_momo' | 'zamtel_kwacha' | 'other';
/** What members see (enabled methods only). */
export interface PaymentAccountPublic {
  id: string; type: PaymentAccountType; label: string; bankName: string; branch: string;
  accountName: string; accountNumber: string; note: string; logoUrl: string | null;
}
/** What admins edit. `label` is only used for type "other"; `displayLabel` is what members see. */
export interface PaymentAccountAdmin extends Omit<PaymentAccountPublic, 'label'> {
  label: string; displayLabel: string; enabled: boolean; logoVersion: string | null; updatedAt: string;
}
export type PaymentAccountInput = Partial<Pick<PaymentAccountAdmin, 'type' | 'enabled' | 'label' | 'bankName' | 'branch' | 'accountName' | 'accountNumber' | 'note'>>;

export interface PaymentSummary { monthTotal: number; monthCount: number; waiting: number; totalReceived: number; totalCount: number }

export interface PaymentMemberMatch {
  id: string; firstName: string; lastName: string; email: string; memberNumber: string | null;
  membershipCategory: string | null; membershipTier: string | null; membershipStatus: string | null;
  isAssociate: boolean; applicationApproved: boolean; amountDue: number | null; suggestedKind: 'registration' | 'renewal';
}

export interface ManualChange { id: string; timestamp: string; action: string; who: string; whoEmail: string; member: string | null; description: string; reason: string | null }
export interface FinanceAccount { id: string; firstName: string; lastName: string; email: string; createdAt: string; passwordSet: boolean; active?: boolean; twoFactorEnabled?: boolean; lastLogin?: string | null }

/** Settings > Organisation settings (GET/PUT /api/config/org). See backend/src/orgSettings.ts. */
export interface OrgSettings {
  renewalWindowDays: number;
  firstReminderDays: number;
  secondReminderDays: number;
  sendExpiredNotice: boolean;
  financialYearStartMonth: number;
  receiptFooter: string;
  require2faAdmin: boolean;
  require2faFinance: boolean;
  staffSessionHours: number;
}
export interface NotifySettings { paymentReported: boolean; applicationSubmitted: boolean }
export interface SignInEvent { id: string; action: string; timestamp: string; ipAddress?: string | null; userAgent?: string | null }

export interface MobileMoneyCollectionRequest {
  userId: string;
  amount: number;
  accountNumber: string;
  narration?: string;
  currency?: string;
  email?: string;
  callbackUrl?: string;
  subscriptionId?: string;
  tier?: string;
  billingPeriod?: string;
}

export interface MobileMoneyProviderResponse {
  referenceId: string;
  currency: string;
  amount: number;
  accountNumber: string;
  status: string;
  paymentType?: string;
  type?: string;
  identifier?: string;
  externalId?: string;
  message?: string;
}

export interface MobileMoneyCollectionResult {
  payment: Payment;
  provider: MobileMoneyProviderResponse;
}

export interface InstitutionEligibility {
  eligible: boolean;
  reason: string;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'payment' | 'renewal' | 'event' | 'system' | 'welcome' | 'approval' | 'rejection';
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface MemberStats {
  totalMembers: number;
  activeMembers: number;
  pendingMembers: number;
  expiredMembers: number;
  expiringSoon: number;
  byStatus: Record<MembershipStatus, number>;
  newMembersThisMonth: number;
  revenueThisMonth: number;
  revenueThisYear: number;
  pendingApprovals: number;
  byCategory: Record<MembershipCategory, number>;
  byTier: Record<MembershipTier, number>;
  byProvince: ProvinceBreakdown[];
  approvedTotal: number;
}

/** Approved members per province, with the district breakdown inside. */
export interface ProvinceBreakdown {
  province: string;
  total: number;
  districts: { district: string; total: number }[];
}

/** A list route called with ?page= answers with one page and the totals (see backend/src/paging.ts). */
export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Overview "Recent Activity": a member approval or a confirmed payment (GET /api/dashboard/recent-activity). */
export interface DashboardActivityMember {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string | null;
  membershipStatus?: MembershipStatus;
  registrationStatus?: RegistrationStatus;
  membershipTier?: MembershipTier;
  membershipCategory?: MembershipCategory;
  isAssociate?: boolean;
  memberNumber?: string | null;
}
export interface DashboardActivity {
  id: string;
  type: 'member_approved' | 'payment_confirmed';
  at: string;
  applicationId?: string;
  member: DashboardActivityMember | null;
  payment?: { id: string; amount: number; currency: string; kind?: string | null; receiptNumber?: string | null; paymentMethod?: string; receivedAt?: string | null };
}

export interface AnalyticsRecentActivity {
  id: string;
  type:
    | 'member_registration'
    | 'payment_completed'
    | 'payment_failed'
    | 'application_submitted'
    | 'application_review'
    | 'application_approved'
    | 'application_rejected';
  title: string;
  description: string;
  timestamp: string;
}

export interface MembershipTierConfig {
  tier: MembershipTier;
  name: string;
  price: number;
  currency: string;
  billingPeriod: 'monthly' | 'yearly';
  features: string[];
  maxMembers?: number;
}

export type BackupType = 'full' | 'incremental' | 'differential';
export type BackupStatus = 'pending' | 'in_progress' | 'completed' | 'failed';
export type BackupFrequency = 'hourly' | 'daily' | 'weekly' | 'monthly';

export interface BackupConfig {
  id: string;
  name: string;
  type: BackupType;
  frequency: BackupFrequency;
  retentionDays: number;
  enabled: boolean;
  lastRun?: string;
  nextRun?: string;
  storageLocation: string;
  compressionEnabled: boolean;
  encryptionEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Backup {
  id: string;
  configId: string;
  configName: string;
  type: BackupType;
  status: BackupStatus;
  size: number;
  sizeFormatted: string;
  duration: number;
  createdAt: string;
  completedAt?: string;
  storageLocation: string;
  compressed: boolean;
  encrypted: boolean;
  createdBy: string;
  errorMessage?: string;
}

export interface RestorePoint {
  id: string;
  backupId: string;
  name: string;
  createdAt: string;
  size: number;
  sizeFormatted: string;
  type: BackupType;
  status: 'available' | 'expired' | 'corrupted';
}

export interface DisasterRecoveryPlan {
  id: string;
  name: string;
  description: string;
  rto: number;
  rpo: number;
  enabled: boolean;
  lastTested?: string;
  nextTest?: string;
  testStatus: 'passed' | 'failed' | 'pending';
  createdAt: string;
  updatedAt: string;
}

export type MetricType = 'cpu' | 'memory' | 'disk' | 'network' | 'response_time' | 'error_rate' | 'throughput';
export type AlertSeverity = 'info' | 'warning' | 'critical';
export type SystemStatus = 'healthy' | 'degraded' | 'down';

export interface SystemMetric {
  id: string;
  type: MetricType;
  name: string;
  value: number;
  unit: string;
  timestamp: string;
  threshold?: {
    warning: number;
    critical: number;
  };
}

export interface SystemHealth {
  status: SystemStatus;
  uptime: number;
  lastCheck: string;
  services: ServiceHealth[];
  metrics: {
    cpu: number;
    memory: number;
    disk: number;
    network: number;
  };
}

export interface ServiceHealth {
  name: string;
  status: 'running' | 'stopped' | 'degraded';
  uptime: number;
  lastRestart?: string;
  cpuUsage: number;
  memoryUsage: number;
}

export interface PerformanceAlert {
  id: string;
  type: MetricType;
  severity: AlertSeverity;
  message: string;
  value: number;
  threshold: number;
  timestamp: string;
  acknowledged: boolean;
  resolvedAt?: string;
}

export interface PerformanceReport {
  id: string;
  name: string;
  period: {
    start: string;
    end: string;
  };
  metrics: {
    avgResponseTime: number;
    maxResponseTime: number;
    minResponseTime: number;
    errorRate: number;
    throughput: number;
    availability: number;
  };
  generatedAt: string;
}

export type AuditAction =
  | 'user.login'
  | 'user.logout'
  | 'user.register'
  | 'user.profile.update'
  | 'user.password.change'
  | 'user.email.update'
  | 'member.create'
  | 'member.update'
  | 'member.delete'
  | 'member.approve'
  | 'member.reject'
  | 'member.suspend'
  | 'member.reactivate'
  | 'subscription.create'
  | 'subscription.update'
  | 'subscription.cancel'
  | 'subscription.upgrade'
  | 'subscription.downgrade'
  | 'payment.processed'
  | 'payment.failed'
  | 'payment.refunded'
  | 'backup.created'
  | 'backup.deleted'
  | 'backup.restored'
  | 'system.config.update'
  | 'system.monitoring.start'
  | 'system.monitoring.stop'
  | 'permission.granted'
  | 'permission.revoked'
  | 'role.assigned'
  | 'role.changed'
  | 'audit.log.export'
  | 'audit.log.view'
  | 'audit.log.delete'
  | 'payment.initiate';

export type AuditCategory = 'user' | 'member' | 'subscription' | 'system' | 'permission' | 'audit' | 'auth' | 'payment';

export interface AuditLog {
  id: string;
  action: AuditAction;
  category: AuditCategory;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  targetId?: string;
  targetType?: string;
  targetName?: string;
  description: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, JsonValue>;
  timestamp: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
}

export interface AuditLogFilter {
  userId?: string;
  action?: AuditAction;
  category?: AuditCategory;
  startDate?: string;
  endDate?: string;
  severity?: string;
  search?: string;
}

export interface ActivitySummary {
  totalActions: number;
  uniqueUsers: number;
  actionsByCategory: Record<AuditCategory, number>;
  actionsByAction: Record<AuditAction, number>;
  topUsers: Array<{
    userId: string;
    userName: string;
    actionCount: number;
  }>;
  period: {
    start: string;
    end: string;
  };
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  target: 'all' | 'individual' | 'student' | 'institutional' | 'custom';
  createdAt: string;
  updatedAt: string;
  senderId?: string;
  sender?: {
    firstName: string;
    lastName: string;
    avatar?: string;
  };
}
