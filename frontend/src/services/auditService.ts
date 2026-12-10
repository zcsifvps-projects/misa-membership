import { 
  AuditLog, 
  AuditAction, 
  AuditCategory, 
  AuditLogFilter, 
  ActivitySummary,
  JsonValue,
  UserRole 
} from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

function getToken(): string | null {
  try { return localStorage.getItem('authToken'); } catch { return null; }
}

async function fetchJson(url: string, options: RequestInit = {}) {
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
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody.error || `HTTP error! status: ${response.status}`);
  }
  return response.json();
}

class AuditService {
  private static instance: AuditService;

  static getInstance(): AuditService {
    if (!AuditService.instance) {
      AuditService.instance = new AuditService();
    }
    return AuditService.instance;
  }

  // Audit Logging
  async logAction(params: {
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
    severity?: 'info' | 'warning' | 'error' | 'critical';
  }): Promise<AuditLog> {
    return fetchJson(`${API_BASE}/audit`, {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }

  // Query Audit Logs
  async getAuditLogs(filter?: AuditLogFilter, limit: number = 100): Promise<AuditLog[]> {
    const params = new URLSearchParams();
    if (filter) {
      if (filter.userId) params.append('userId', filter.userId);
      if (filter.action) params.append('action', filter.action);
      if (filter.category) params.append('category', filter.category);
      if (filter.startDate) params.append('startDate', filter.startDate);
      if (filter.endDate) params.append('endDate', filter.endDate);
      if (filter.severity) params.append('severity', filter.severity);
      if (filter.search) params.append('search', filter.search);
    }
    params.append('limit', limit.toString());

    return fetchJson(`${API_BASE}/audit?${params.toString()}`);
  }

  /** One page of audit logs, filtered on the server (newest first). */
  async getAuditLogsPage(filter: AuditLogFilter, page: number, pageSize: number): Promise<{ items: AuditLog[]; total: number; page: number; pageSize: number; totalPages: number }> {
    const params = new URLSearchParams();
    if (filter.userId) params.append('userId', filter.userId);
    if (filter.category) params.append('category', filter.category);
    if (filter.startDate) params.append('startDate', filter.startDate);
    if (filter.endDate) params.append('endDate', filter.endDate);
    if (filter.severity) params.append('severity', filter.severity);
    if (filter.search) params.append('search', filter.search);
    params.append('page', String(page));
    params.append('pageSize', String(pageSize));
    return fetchJson(`${API_BASE}/audit?${params.toString()}`);
  }

  async getAuditLogById(id: string): Promise<AuditLog | null> {
    const logs = await this.getAuditLogs({ search: id }, 1);
    return logs.find(log => log.id === id) || null;
  }

  // Activity Summary
  async getActivitySummary(startDate: string, endDate: string): Promise<ActivitySummary> {
    const params = new URLSearchParams({ startDate, endDate });
    return fetchJson(`${API_BASE}/audit/summary?${params.toString()}`);
  }

  // Export Audit Logs
  async exportAuditLogs(filter?: AuditLogFilter, format: 'json' | 'csv' = 'json'): Promise<string> {
    const logs = await this.getAuditLogs(filter, 10000);

    if (format === 'json') {
      return JSON.stringify(logs, null, 2);
    } else {
      // CSV format
      const headers = ['ID', 'Action', 'Category', 'User', 'User Email', 'Target', 'Description', 'Timestamp', 'Severity'];
      const rows = logs.map(log => [
        log.id,
        log.action,
        log.category,
        log.userName,
        log.userEmail,
        log.targetName || '',
        log.description,
        log.timestamp,
        log.severity,
      ]);
      
      const cell = (v: unknown) => {
        let str = v === null || v === undefined ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
        return /[",\n\r]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
      };
      return [headers, ...rows].map(row => row.map(cell).join(',')).join('\n');
    }
  }

  // Delete Audit Logs
  async deleteAuditLogs(filter: AuditLogFilter): Promise<number> {
    const params = new URLSearchParams();
    if (filter.userId) params.append('userId', filter.userId);
    if (filter.action) params.append('action', filter.action);
    if (filter.category) params.append('category', filter.category);
    if (filter.startDate) params.append('startDate', filter.startDate);
    if (filter.endDate) params.append('endDate', filter.endDate);
    if (filter.severity) params.append('severity', filter.severity);

    const result = await fetchJson(`${API_BASE}/audit?${params.toString()}`, {
      method: 'DELETE',
    });
    return result.count;
  }

  // Get Recent Activity
  async getRecentActivity(limit: number = 20): Promise<AuditLog[]> {
    return this.getAuditLogs(undefined, limit);
  }

  // Get User Activity
  async getUserActivity(userId: string, limit: number = 50): Promise<AuditLog[]> {
    return this.getAuditLogs({ userId }, limit);
  }

  // Get Statistics
  async getStatistics(days: number = 30): Promise<{
    totalLogs: number;
    logsBySeverity: Record<string, number>;
    logsByCategory: Record<string, number>;
    logsByDay: Array<{ date: string; count: number }>;
  }> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const endDate = new Date().toISOString();
    const summary = await this.getActivitySummary(startDate, endDate);
    
    // Convert logic to match the expected return type
    const logsBySeverity: Record<string, number> = {
      info: 0,
      warning: 0,
      error: 0,
      critical: 0,
    };
    
    // Note: The backend summary doesn't currently provide severity breakdown or logsByDay.
    // We would need to expand the backend summary or fetch logs and calculate here.
    // For now, let's just return what we have or placeholder.
    
    return {
      totalLogs: summary.totalActions,
      logsBySeverity,
      logsByCategory: summary.actionsByCategory,
      logsByDay: [], // Would need logs by day from backend
    };
  }

  // Utility Methods
  getActionCategory(action: AuditAction): AuditCategory {
    if (action.startsWith('user.')) return 'user';
    if (action.startsWith('member.')) return 'member';
    if (action.startsWith('subscription.') || action.startsWith('payment.')) return 'subscription';
    if (action.startsWith('backup.') || action.startsWith('system.')) return 'system';
    if (action.startsWith('permission.') || action.startsWith('role.')) return 'permission';
    if (action.startsWith('audit.')) return 'audit';
    return 'system';
  }

  // Cleanup
  cleanup(): void {
    // No-op for backend service
  }
}

export const auditService = AuditService.getInstance();
