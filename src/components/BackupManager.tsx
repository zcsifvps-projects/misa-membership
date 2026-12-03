import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/use-toast';
import {
  Database,
  HardDrive,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Play,
  Pause,
  RefreshCw,
  Download,
  Trash2,
  Settings,
  Shield,
  Activity,
  FileText,
  Lock,
  Zap,
  Info,
} from 'lucide-react';
import { backupService } from '@/services/backupService';
import { Backup, BackupConfig, BackupStatus, BackupType, RestorePoint, DisasterRecoveryPlan } from '@/types';

export const BackupManager = () => {
  type BackupHealth = Awaited<ReturnType<typeof backupService.getBackupHealth>>;
  const [backups, setBackups] = useState<Backup[]>([]);
  const [configs, setConfigs] = useState<BackupConfig[]>([]);
  const [restorePoints, setRestorePoints] = useState<RestorePoint[]>([]);
  const [drPlans, setDrPlans] = useState<DisasterRecoveryPlan[]>([]);
  const [health, setHealth] = useState<BackupHealth | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const [backupsData, configsData, restorePointsData, drPlansData, healthData] = await Promise.all([
        backupService.getBackups(),
        backupService.getBackupConfigs(),
        backupService.getRestorePoints(),
        backupService.getDisasterRecoveryPlans(),
        backupService.getBackupHealth(),
      ]);
      setBackups(backupsData);
      setConfigs(configsData);
      setRestorePoints(restorePointsData);
      setDrPlans(drPlansData);
      setHealth(healthData);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load backup data',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateBackup = async (configId: string, type: BackupType) => {
    setIsCreatingBackup(true);
    try {
      const newBackup = await backupService.createBackup(configId, type);
      setBackups((previous) => [newBackup, ...previous]);
      toast({
        title: 'Backup Started',
        description: 'Backup process has been initiated',
      });
      // Refresh after a delay to show progress
      setTimeout(loadData, 5000);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to create backup',
        variant: 'destructive',
      });
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleRestore = async (restorePointId: string) => {
    setIsRestoring(true);
    try {
      const restored = await backupService.restoreFromBackup(restorePointId);
      if (!restored) {
        throw new Error('Restore point is not available');
      }
      toast({
        title: 'Restore Successful',
        description: 'System has been restored from backup',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to restore from backup',
        variant: 'destructive',
      });
    } finally {
      setIsRestoring(false);
    }
  };

  const handleTestDRPlan = async (planId: string) => {
    try {
      const tested = await backupService.testDisasterRecoveryPlan(planId);
      if (!tested) {
        throw new Error('Plan not found');
      }
      toast({
        title: 'DR Test Completed',
        description: 'Disaster recovery plan test passed',
      });
      loadData();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'DR test failed',
        variant: 'destructive',
      });
    }
  };

  const handleCancelBackup = async (backupId: string) => {
    try {
      const cancelled = await backupService.cancelBackup(backupId);
      if (!cancelled) throw new Error('Backup not found');
      toast({
        title: 'Backup Cancelled',
        description: 'The backup job was cancelled successfully.',
      });
      loadData();
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to cancel backup',
        variant: 'destructive',
      });
    }
  };

  const handleDownloadBackup = async (backup: Backup) => {
    try {
      const payload = await backupService.getBackupDownloadPayload(backup.id);
      if (!payload) throw new Error('Backup not ready');

      const blob = new Blob([payload], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `backup-${backup.id}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to download backup payload',
        variant: 'destructive',
      });
    }
  };

  const handleToggleConfig = async (configId: string, enabled: boolean) => {
    try {
      const updated = await backupService.updateBackupConfig(configId, { enabled });
      if (!updated) throw new Error('Configuration not found');
      setConfigs((previous) => previous.map((config) => (config.id === configId ? updated : config)));
      toast({
        title: 'Configuration Updated',
        description: `Backup configuration ${enabled ? 'enabled' : 'disabled'}.`,
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to update backup configuration',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteConfig = async (config: BackupConfig) => {
    const confirmed = window.confirm(`Delete "${config.name}" backup configuration?`);
    if (!confirmed) return;

    try {
      const deleted = await backupService.deleteBackupConfig(config.id);
      if (!deleted) throw new Error('Configuration not found');
      setConfigs((previous) => previous.filter((entry) => entry.id !== config.id));
      toast({
        title: 'Configuration Deleted',
        description: `"${config.name}" has been deleted.`,
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to delete configuration',
        variant: 'destructive',
      });
    }
  };

  const handleRunNow = async (config: BackupConfig) => {
    await handleCreateBackup(config.id, config.type);
  };

  const handleToggleDrPlan = async (planId: string, enabled: boolean) => {
    try {
      const updated = await backupService.updateDisasterRecoveryPlan(planId, { enabled });
      if (!updated) throw new Error('DR plan not found');
      setDrPlans((previous) => previous.map((plan) => (plan.id === planId ? updated : plan)));
      toast({
        title: 'DR Plan Updated',
        description: `Disaster recovery plan ${enabled ? 'activated' : 'deactivated'}.`,
      });
    } catch {
      toast({
        title: 'Error',
        description: 'Failed to update DR plan',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadge = (status: BackupStatus) => {
    const variants = {
      pending: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      in_progress: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      completed: 'bg-green-100 text-green-800 hover:bg-green-100',
      failed: 'bg-red-100 text-red-800 hover:bg-red-100',
    };
    const icons = {
      pending: <Clock className="w-3 h-3" />,
      in_progress: <RefreshCw className="w-3 h-3 animate-spin" />,
      completed: <CheckCircle className="w-3 h-3" />,
      failed: <XCircle className="w-3 h-3" />,
    };
    return (
      <Badge className={variants[status]}>
        {icons[status]}
        <span className="ml-1 capitalize">{status.replace('_', ' ')}</span>
      </Badge>
    );
  };

  const getTypeBadge = (type: BackupType) => {
    const variants = {
      full: 'bg-purple-100 text-purple-800 hover:bg-purple-100',
      incremental: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      differential: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100',
    };
    return <Badge className={variants[type]}>{type}</Badge>;
  };

  const HealthOverview = () => (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Backups</CardTitle>
          <Database className="h-4 w-4 text-blue-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{health?.totalBackups || 0}</div>
          <p className="text-xs text-gray-600 mt-1">
            {health?.successfulBackups || 0} successful
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
          <CheckCircle className="h-4 w-4 text-green-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {health?.totalBackups 
              ? Math.round((health.successfulBackups / health.totalBackups) * 100) 
              : 0}%
          </div>
          <p className="text-xs text-gray-600 mt-1">
            {health?.failedBackups || 0} failed
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Storage Used</CardTitle>
          <HardDrive className="h-4 w-4 text-purple-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{health?.totalStorageUsed || '0 MB'}</div>
          <p className="text-xs text-gray-600 mt-1">
            Avg: {health?.averageBackupSize || '0 MB'}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Last Backup</CardTitle>
          <Clock className="h-4 w-4 text-amber-600" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {health?.lastBackup 
              ? new Date(health.lastBackup).toLocaleDateString()
              : 'Never'}
          </div>
          <p className="text-xs text-gray-600 mt-1">
            {health?.lastBackup 
              ? new Date(health.lastBackup).toLocaleTimeString()
              : 'No backups yet'}
          </p>
        </CardContent>
      </Card>
    </div>
  );

  const BackupsTab = () => (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Backup History</h3>
          <p className="text-sm text-gray-600">View and manage all system backups</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadData}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
          <CreateBackupDialog
            configs={configs}
            onCreate={handleCreateBackup}
            isCreating={isCreatingBackup}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          <ScrollArea className="h-[500px]">
            <div className="space-y-4">
              {backups.length === 0 && (
                <p className="text-sm text-gray-600">No backups found.</p>
              )}
              {backups.map((backup) => (
                <div key={backup.id} className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Database className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{backup.configName}</h4>
                        <p className="text-sm text-gray-600">
                          Created {new Date(backup.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      {getStatusBadge(backup.status)}
                      {getTypeBadge(backup.type)}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3">
                    <div>
                      <p className="text-xs text-gray-600">Size</p>
                      <p className="text-sm font-medium text-gray-900">{backup.sizeFormatted}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Duration</p>
                      <p className="text-sm font-medium text-gray-900">{Math.round(backup.duration / 60)} min</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Storage</p>
                      <p className="text-sm font-medium text-gray-900 truncate">{backup.storageLocation}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Security</p>
                      <div className="flex gap-1">
                        {backup.compressed && <Badge variant="outline" className="text-xs"><Zap className="w-3 h-3 mr-1" />Compressed</Badge>}
                        {backup.encrypted && <Badge variant="outline" className="text-xs"><Lock className="w-3 h-3 mr-1" />Encrypted</Badge>}
                      </div>
                    </div>
                  </div>

                  {backup.status === 'in_progress' && (
                    <div className="mb-3">
                      <Progress value={50} className="h-2" />
                      <p className="text-xs text-gray-600 mt-1">Backup in progress...</p>
                    </div>
                  )}

                  {backup.errorMessage && (
                    <Alert className="mb-3">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription className="text-sm">{backup.errorMessage}</AlertDescription>
                    </Alert>
                  )}

                  <div className="flex gap-2">
                    {backup.status === 'completed' && (
                      <Button size="sm" variant="outline" onClick={() => void handleDownloadBackup(backup)}>
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    )}
                    {backup.status === 'in_progress' && (
                      <Button size="sm" variant="outline" onClick={() => void handleCancelBackup(backup.id)}>
                        <Pause className="w-4 h-4 mr-2" />
                        Cancel
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        toast({
                          title: backup.configName,
                          description: `Status: ${backup.status.replace('_', ' ')} | Size: ${backup.sizeFormatted}`,
                        });
                      }}
                    >
                      <FileText className="w-4 h-4 mr-2" />
                      Details
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );

  const ConfigsTab = () => (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">Backup Configurations</h3>
          <p className="text-sm text-gray-600">Manage automated backup schedules</p>
        </div>
        <Button
          className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
          onClick={() => {
            toast({
              title: 'New Configuration',
              description: 'Configuration creation UI will be added in the next update.',
            });
          }}
        >
          <Settings className="w-4 h-4 mr-2" />
          New Configuration
        </Button>
      </div>

      <div className="grid gap-4">
        {configs.map((config) => (
          <Card key={config.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                    <Settings className="w-5 h-5 text-purple-600" />
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">{config.name}</h4>
                    <p className="text-sm text-gray-600">
                      {config.frequency} - {config.type} backup
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={config.enabled ? 'default' : 'secondary'}>
                    {config.enabled ? 'Enabled' : 'Disabled'}
                  </Badge>
                  <Switch
                    checked={config.enabled}
                    onCheckedChange={(enabled) => {
                      void handleToggleConfig(config.id, enabled);
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div>
                  <p className="text-xs text-gray-600">Retention</p>
                  <p className="text-sm font-medium text-gray-900">{config.retentionDays} days</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Last Run</p>
                  <p className="text-sm font-medium text-gray-900">
                    {config.lastRun ? new Date(config.lastRun).toLocaleString() : 'Never'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Next Run</p>
                  <p className="text-sm font-medium text-gray-900">
                    {config.nextRun ? new Date(config.nextRun).toLocaleString() : 'Not scheduled'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Storage</p>
                  <p className="text-sm font-medium text-gray-900 truncate">{config.storageLocation}</p>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isCreatingBackup || !config.enabled}
                  onClick={() => {
                    void handleRunNow(config);
                  }}
                >
                  <Play className="w-4 h-4 mr-2" />
                  Run Now
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    toast({
                      title: 'Edit Configuration',
                      description: 'Configuration editing will be added in the next update.',
                    });
                  }}
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void handleDeleteConfig(config);
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
        {configs.length === 0 && (
          <Card>
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">No backup configurations found.</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );

  const RestoreTab = () => (
    <div className="space-y-6 min-w-0">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Restore Points</h3>
        <p className="text-sm text-gray-600">Select a backup point to restore the system</p>
      </div>

      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Restoring from a backup will replace all current data. This action cannot be undone.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4">
        {restorePoints.length === 0 && (
          <Card>
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">No restore points available.</p>
            </CardContent>
          </Card>
        )}
        {restorePoints.map((point) => (
          <Card key={point.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <RefreshCw className="w-5 h-5 text-green-600" />
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">{point.name}</h4>
                    <p className="text-sm text-gray-600">
                      {new Date(point.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {getTypeBadge(point.type)}
                  <Badge variant="outline">{point.sizeFormatted}</Badge>
                </div>
              </div>

              <div className="flex gap-2 mt-4">
                <Button
                  size="sm"
                  onClick={() => handleRestore(point.id)}
                  disabled={isRestoring}
                  className="bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700"
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${isRestoring ? 'animate-spin' : ''}`} />
                  {isRestoring ? 'Restoring...' : 'Restore'}
                </Button>
                <Button size="sm" variant="outline">
                  <FileText className="w-4 h-4 mr-2" />
                  View Details
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  const DisasterRecoveryTab = () => (
    <div className="space-y-6 min-w-0">
      <div>
        <h3 className="text-lg font-semibold text-gray-900">Disaster Recovery Plans</h3>
        <p className="text-sm text-gray-600">Manage and test disaster recovery procedures</p>
      </div>

      <div className="grid gap-4">
        {drPlans.length === 0 && (
          <Card>
            <CardContent className="p-6">
              <p className="text-sm text-gray-600">No disaster recovery plans configured.</p>
            </CardContent>
          </Card>
        )}
        {drPlans.map((plan) => (
          <Card key={plan.id}>
            <CardContent className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center">
                    <Shield className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <h4 className="font-medium text-gray-900">{plan.name}</h4>
                    <p className="text-sm text-gray-600">{plan.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={plan.enabled ? 'default' : 'secondary'}>
                    {plan.enabled ? 'Active' : 'Inactive'}
                  </Badge>
                  <Switch
                    checked={plan.enabled}
                    onCheckedChange={(enabled) => {
                      void handleToggleDrPlan(plan.id, enabled);
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                <div>
                  <p className="text-xs text-gray-600">RTO</p>
                  <p className="text-sm font-medium text-gray-900">{plan.rto} min</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">RPO</p>
                  <p className="text-sm font-medium text-gray-900">{plan.rpo} min</p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Last Tested</p>
                  <p className="text-sm font-medium text-gray-900">
                    {plan.lastTested ? new Date(plan.lastTested).toLocaleDateString() : 'Never'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-600">Test Status</p>
                  <Badge variant={plan.testStatus === 'passed' ? 'default' : 'secondary'}>
                    {plan.testStatus}
                  </Badge>
                </div>
              </div>

              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleTestDRPlan(plan.id)}
                >
                  <Activity className="w-4 h-4 mr-2" />
                  Test Plan
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    toast({
                      title: 'Edit DR Plan',
                      description: 'DR plan editing will be added in the next update.',
                    });
                  }}
                >
                  <Settings className="w-4 h-4 mr-2" />
                  Edit
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );

  return (
    <div className="space-y-6 min-w-0">
      {isLoading && (
        <Alert>
          <RefreshCw className="h-4 w-4 animate-spin" />
          <AlertDescription>Loading backup and disaster recovery data...</AlertDescription>
        </Alert>
      )}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Backup & Disaster Recovery</h2>
        <p className="text-gray-600 mt-1">
          Manage automated backups, restore points, and disaster recovery plans
        </p>
      </div>

      <HealthOverview />

      <Tabs defaultValue="backups">
        <TabsList className="w-full overflow-x-auto flex-nowrap justify-start">
          <TabsTrigger value="backups">Backups</TabsTrigger>
          <TabsTrigger value="configs">Configurations</TabsTrigger>
          <TabsTrigger value="restore">Restore</TabsTrigger>
          <TabsTrigger value="dr">Disaster Recovery</TabsTrigger>
        </TabsList>

        <TabsContent value="backups" className="mt-6">
          <BackupsTab />
        </TabsContent>

        <TabsContent value="configs" className="mt-6">
          <ConfigsTab />
        </TabsContent>

        <TabsContent value="restore" className="mt-6">
          <RestoreTab />
        </TabsContent>

        <TabsContent value="dr" className="mt-6">
          <DisasterRecoveryTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

// Dialog Component for Creating Backups
const CreateBackupDialog = ({
  configs,
  onCreate,
  isCreating,
}: {
  configs: BackupConfig[];
  onCreate: (configId: string, type: BackupType) => void;
  isCreating: boolean;
}) => {
  const [open, setOpen] = useState(false);
  const [selectedConfig, setSelectedConfig] = useState('');
  const [backupType, setBackupType] = useState<BackupType>('full');

  const handleCreate = () => {
    if (selectedConfig) {
      onCreate(selectedConfig, backupType);
      setOpen(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700">
          <Database className="w-4 h-4 mr-2" />
          Create Backup
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Backup</DialogTitle>
          <DialogDescription>
            Select a backup configuration and type to create a new backup
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Backup Configuration</Label>
            <Select value={selectedConfig} onValueChange={setSelectedConfig}>
              <SelectTrigger>
                <SelectValue placeholder="Select configuration" />
              </SelectTrigger>
              <SelectContent>
                {configs.map((config) => (
                  <SelectItem key={config.id} value={config.id}>
                    {config.name} ({config.frequency})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Backup Type</Label>
            <Select value={backupType} onValueChange={(value: BackupType) => setBackupType(value)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="full">Full Backup</SelectItem>
                <SelectItem value="incremental">Incremental Backup</SelectItem>
                <SelectItem value="differential">Differential Backup</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            disabled={!selectedConfig || isCreating}
            className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
          >
            {isCreating ? 'Creating...' : 'Create Backup'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};


