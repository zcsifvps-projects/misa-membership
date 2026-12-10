import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Database, Download, Loader2, RefreshCw, ShieldCheck, AlertTriangle, HardDrive } from 'lucide-react';
import { toast } from 'sonner';
import { DataPagination } from '@/components/ui/data-pagination';
import { useServerPagination } from '@/hooks/usePagination';

interface BackupRow {
  id: string;
  sizeFormatted: string;
  size: number;
  createdAt: string;
  status: string;
  duration: number;
  fileExists: boolean;
  filename: string | null;
}

interface ListResponse {
  backups: BackupRow[];
  lastRun: string | null;
  daysSinceLastBackup: number | null;
  reminderEnabled: boolean;
  reminderDue: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
}

const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem('authToken');
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export const BackupManager = () => {
  const [data, setData] = useState<ListResponse | null>(null);
  const [running, setRunning] = useState(false);

  // One page of backups at a time; the reminder details come with every page.
  const fetchPage = useCallback(async (page: number, pageSize: number) => {
    const res = await fetch(`/api/backup/list?page=${page}&pageSize=${pageSize}`, { headers: authHeaders() });
    if (!res.ok) throw new Error('Failed to load backups');
    const body: ListResponse = await res.json();
    setData(body);
    const total = body.total ?? body.backups.length;
    return { items: body.backups, total, page: body.page ?? 1, pageSize: body.pageSize ?? pageSize, totalPages: body.totalPages ?? 1 };
  }, []);
  const list = useServerPagination<BackupRow>(fetchPage, { storageKey: 'backups' });
  const loading = list.initialLoading;
  const load = list.reload;
  useEffect(() => { if (list.error) toast.error('Could not load backups'); }, [list.error]);

  const runBackup = async () => {
    setRunning(true);
    try {
      const res = await fetch('/api/backup/run', { method: 'POST', headers: authHeaders() });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Backup failed');
      }
      toast.success('Backup created');
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Backup failed');
    } finally {
      setRunning(false);
    }
  };

  const download = (id: string) => {
    const token = localStorage.getItem('authToken');
    fetch(`/api/backup/download-file/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => { if (!r.ok) throw new Error(); return r.blob(); })
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = list.items.find((b) => b.id === id)?.filename || 'backup.sql';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        URL.revokeObjectURL(url);
      })
      .catch(() => toast.error('Download failed'));
  };

  const toggleReminder = async (enabled: boolean) => {
    try {
      await fetch('/api/backup/reminder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ enabled }),
      });
      setData((prev) => (prev ? { ...prev, reminderEnabled: enabled } : prev));
      toast.success(enabled ? 'Weekly reminder on' : 'Weekly reminder off');
    } catch {
      toast.error('Could not update reminder');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-gray-400">
        <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading backups...
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Backup &amp; Recovery</h2>
          <p className="text-gray-600 mt-1">Create and download full backups of the platform database.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => load()}><RefreshCw className="w-4 h-4 mr-2" />Refresh</Button>
          <Button onClick={runBackup} disabled={running} className="bg-blue-600 hover:bg-blue-700 text-white">
            {running ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Backing up...</> : <><Database className="w-4 h-4 mr-2" />Back up now</>}
          </Button>
        </div>
      </div>

      {data?.reminderDue && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <AlertTitle className="text-amber-900">Time for a backup</AlertTitle>
          <AlertDescription className="text-amber-800">
            {data.daysSinceLastBackup === null
              ? 'No backup has been taken yet. Create one now to protect the platform data.'
              : `It has been ${data.daysSinceLastBackup} days since the last backup. A weekly backup is recommended.`}
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-blue-600" />
            <CardTitle className="text-base sm:text-lg">Weekly reminder</CardTitle>
          </div>
          <CardDescription>Show a reminder when it has been more than 7 days since the last backup.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <Label htmlFor="reminder" className="text-sm">Remind me weekly to back up</Label>
            <Switch id="reminder" checked={data?.reminderEnabled ?? true} onCheckedChange={toggleReminder} />
          </div>
          {data?.lastRun && (
            <p className="text-xs text-gray-500 mt-3">Last backup: {new Date(data.lastRun).toLocaleString()}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <HardDrive className="h-5 w-5 text-gray-600" />
            <CardTitle className="text-base sm:text-lg">Backups</CardTitle>
          </div>
          <CardDescription>Full database snapshots, newest first.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.total === 0 ? (
            <div className="text-center py-10 text-gray-400">
              <Database className="w-10 h-10 mx-auto mb-3 opacity-40" />
              <p className="font-medium">No backups yet</p>
              <p className="text-sm mt-1">Click &ldquo;Back up now&rdquo; to create your first backup.</p>
            </div>
          ) : (
            <>
            <div className={`divide-y divide-gray-100 transition-opacity duration-150 ${list.loading ? 'opacity-60' : ''}`} aria-busy={list.loading || undefined}>
              {list.items.map((b) => (
                <div key={b.id} className="flex items-center justify-between py-3 gap-3 flex-wrap">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{new Date(b.createdAt).toLocaleString()}</p>
                    <p className="text-xs text-gray-500">{b.sizeFormatted} · {b.status}{b.duration ? ` · ${b.duration}s` : ''}</p>
                  </div>
                  <Button
                    variant="outline" size="sm"
                    disabled={!b.fileExists}
                    onClick={() => download(b.id)}
                    title={b.fileExists ? 'Download .sql' : 'File no longer on disk'}
                  >
                    <Download className="w-4 h-4 mr-1" />{b.fileExists ? 'Download' : 'Unavailable'}
                  </Button>
                </div>
              ))}
            </div>
            <DataPagination {...list.pagination} busy={list.loading} itemLabel="backups" />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
