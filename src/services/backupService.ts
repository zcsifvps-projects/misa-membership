import { Backup, BackupConfig, BackupType, DisasterRecoveryPlan, RestorePoint } from '@/types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

type BackupHealth = {
  totalBackups: number;
  successfulBackups: number;
  failedBackups: number;
  lastBackup: string | null;
  averageBackupSize: string;
  totalStorageUsed: string;
};

function getToken(): string | null {
  try { return localStorage.getItem('authToken'); } catch { return null; }
}

async function fetchJson<T>(url: string, options: RequestInit = {}): Promise<T> {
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
      const body = await response.json();
      if (body?.error) message = String(body.error);
    } catch {
      // ignore parsing failures
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

class BackupService {
  private static instance: BackupService;

  static getInstance(): BackupService {
    if (!BackupService.instance) {
      BackupService.instance = new BackupService();
    }
    return BackupService.instance;
  }

  async getBackupConfigs(): Promise<BackupConfig[]> {
    return fetchJson<BackupConfig[]>(`${API_BASE}/backup/configs`);
  }

  async getBackupConfig(id: string): Promise<BackupConfig | null> {
    const configs = await this.getBackupConfigs();
    return configs.find((config) => config.id === id) || null;
  }

  async createBackupConfig(config: Omit<BackupConfig, 'id' | 'createdAt' | 'updatedAt'>): Promise<BackupConfig> {
    return fetchJson<BackupConfig>(`${API_BASE}/backup/configs`, {
      method: 'POST',
      body: JSON.stringify(config),
    });
  }

  async updateBackupConfig(id: string, updates: Partial<BackupConfig>): Promise<BackupConfig | null> {
    try {
      return await fetchJson<BackupConfig>(`${API_BASE}/backup/configs/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    } catch {
      return null;
    }
  }

  async deleteBackupConfig(id: string): Promise<boolean> {
    try {
      const result = await fetchJson<{ success: boolean }>(`${API_BASE}/backup/configs/${id}`, {
        method: 'DELETE',
      });
      return result.success;
    } catch {
      return false;
    }
  }

  async getBackups(limit: number = 50): Promise<Backup[]> {
    return fetchJson<Backup[]>(`${API_BASE}/backup/backups?limit=${encodeURIComponent(String(limit))}`);
  }

  async getBackup(id: string): Promise<Backup | null> {
    const backups = await this.getBackups(200);
    return backups.find((backup) => backup.id === id) || null;
  }

  async createBackup(configId: string, type: BackupType): Promise<Backup> {
    return fetchJson<Backup>(`${API_BASE}/backup/backups`, {
      method: 'POST',
      body: JSON.stringify({ configId, type }),
    });
  }

  async cancelBackup(backupId: string): Promise<boolean> {
    try {
      const result = await fetchJson<{ success: boolean }>(`${API_BASE}/backup/backups/${backupId}/cancel`, {
        method: 'POST',
      });
      return result.success;
    } catch {
      return false;
    }
  }

  async getRestorePoints(): Promise<RestorePoint[]> {
    return fetchJson<RestorePoint[]>(`${API_BASE}/backup/restore-points`);
  }

  async restoreFromBackup(restorePointId: string): Promise<boolean> {
    try {
      const result = await fetchJson<{ success: boolean }>(`${API_BASE}/backup/restore/${restorePointId}`, {
        method: 'POST',
      });
      return result.success;
    } catch {
      return false;
    }
  }

  async getDisasterRecoveryPlans(): Promise<DisasterRecoveryPlan[]> {
    return fetchJson<DisasterRecoveryPlan[]>(`${API_BASE}/backup/dr-plans`);
  }

  async testDisasterRecoveryPlan(planId: string): Promise<boolean> {
    try {
      const result = await fetchJson<{ success: boolean }>(`${API_BASE}/backup/dr-plans/${planId}/test`, {
        method: 'POST',
      });
      return result.success;
    } catch {
      return false;
    }
  }

  async updateDisasterRecoveryPlan(id: string, updates: Partial<DisasterRecoveryPlan>): Promise<DisasterRecoveryPlan | null> {
    try {
      return await fetchJson<DisasterRecoveryPlan>(`${API_BASE}/backup/dr-plans/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates),
      });
    } catch {
      return null;
    }
  }

  async getBackupDownloadPayload(backupId: string): Promise<string | null> {
    try {
      const payload = await fetchJson<Record<string, unknown>>(`${API_BASE}/backup/backups/${backupId}/download`);
      return JSON.stringify(payload, null, 2);
    } catch {
      return null;
    }
  }

  async getBackupHealth(): Promise<BackupHealth> {
    return fetchJson<BackupHealth>(`${API_BASE}/backup/health`);
  }

  startAutomatedBackups(): void {
    // intentionally no-op; server owns scheduling
  }

  stopAutomatedBackups(): void {
    // intentionally no-op; server owns scheduling
  }

  async validateBackup(backupId: string): Promise<boolean> {
    const backup = await this.getBackup(backupId);
    return backup?.status === 'completed';
  }

  async cleanupOldBackups(_retentionDays: number): Promise<number> {
    // cleanup is server-managed for persisted backups
    return 0;
  }
}

export const backupService = BackupService.getInstance();
