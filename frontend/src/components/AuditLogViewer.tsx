import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from '@/components/ui/use-toast';
import {
  FileText,
  Search,
  Download,
  Trash2,
  User,
  Calendar,
  Shield,
  RefreshCw,
  BarChart3,
  TrendingUp,
} from 'lucide-react';
import { auditService } from '@/services/auditService';
import { ActivitySummary, AuditLog, AuditCategory, AlertSeverity } from '@/types';

export const AuditLogViewer = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [dateRange, setDateRange] = useState({ start: '', end: '' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  useEffect(() => {
    loadAuditLogs();
  }, []);

  const loadAuditLogs = async () => {
    setIsLoading(true);
    try {
      const auditLogs = await auditService.getAuditLogs(undefined, 1000);
      setLogs(auditLogs);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load audit logs',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const filteredLogs = useCallback(() => {
    let filtered = logs;
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(log =>
        log.description.toLowerCase().includes(term) ||
        log.userName.toLowerCase().includes(term) ||
        log.userEmail.toLowerCase().includes(term) ||
        (log.targetName?.toLowerCase().includes(term) ?? false)
      );
    }
    if (selectedCategory !== 'all') filtered = filtered.filter(log => log.category === selectedCategory);
    if (selectedSeverity !== 'all') filtered = filtered.filter(log => log.severity === selectedSeverity);
    if (dateRange.start) filtered = filtered.filter(log => new Date(log.timestamp) >= new Date(dateRange.start));
    if (dateRange.end) filtered = filtered.filter(log => new Date(log.timestamp) <= new Date(dateRange.end));
    return filtered;
  }, [logs, searchTerm, selectedCategory, selectedSeverity, dateRange.start, dateRange.end]);

  const allFiltered = filteredLogs();
  const totalPages = Math.ceil(allFiltered.length / itemsPerPage);
  const safePage = Math.min(currentPage, totalPages || 1);
  const paginatedLogs = allFiltered.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage);

  const handleExport = async (format: 'json' | 'csv') => {
    try {
      const filter = {
        search: searchTerm,
        category: selectedCategory !== 'all' ? selectedCategory as AuditCategory : undefined,
        severity: selectedSeverity !== 'all' ? selectedSeverity as AlertSeverity : undefined,
        startDate: dateRange.start,
        endDate: dateRange.end,
      };

      const exportData = await auditService.exportAuditLogs(filter, format);
      const blob = new Blob([exportData], { type: format === 'json' ? 'application/json' : 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({
        title: 'Export Successful',
        description: `Audit logs exported as ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast({
        title: 'Export Failed',
        description: 'Failed to export audit logs',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteFiltered = async () => {
    if (allFiltered.length === 0) {
      toast({
        title: 'No Logs to Delete',
        description: 'No logs match the current filters',
      });
      return;
    }

    const filter = {
      search: searchTerm,
      category: selectedCategory !== 'all' ? selectedCategory as AuditCategory : undefined,
      severity: selectedSeverity !== 'all' ? selectedSeverity as AlertSeverity : undefined,
      startDate: dateRange.start,
      endDate: dateRange.end,
    };

    try {
      const deletedCount = await auditService.deleteAuditLogs(filter);
      await loadAuditLogs();
      toast({
        title: 'Delete Successful',
        description: `${deletedCount} audit logs deleted`,
      });
    } catch (error) {
      toast({
        title: 'Delete Failed',
        description: 'Failed to delete audit logs',
        variant: 'destructive',
      });
    }
  };

  const getSeverityColor = (severity: string) => {
    const colors = {
      info: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      warning: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      error: 'bg-red-100 text-red-800 hover:bg-red-100',
      critical: 'bg-red-100 text-red-800 hover:bg-red-100',
    };
    return colors[severity] || 'bg-gray-100 text-gray-800 hover:bg-gray-100';
  };

  const getCategoryIcon = (category: string) => {
    const icons = {
      user: <User className="w-4 h-4" />,
      member: <User className="w-4 h-4" />,
      subscription: <FileText className="w-4 h-4" />,
      system: <Shield className="w-4 h-4" />,
      permission: <Shield className="w-4 h-4" />,
      audit: <FileText className="w-4 h-4" />,
    };
    return icons[category] || <FileText className="w-4 h-4" />;
  };

  const getActionColor = (action: string) => {
    if (action.includes('create') || action.includes('login')) return 'bg-green-100 text-green-800';
    if (action.includes('update')) return 'bg-blue-100 text-blue-800';
    if (action.includes('delete')) return 'bg-red-100 text-red-800';
    if (action.includes('failed') || action.includes('error')) return 'bg-red-100 text-red-800';
    return 'bg-gray-100 text-gray-800';
  };

  const renderLogsTab = () => (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-col gap-4">
        <div className="flex gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <Input
              placeholder="Search logs..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
              className="pl-10"
            />
          </div>
          <Select value={selectedCategory} onValueChange={(v) => { setSelectedCategory(v); setCurrentPage(1); }}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Categories</SelectItem>
              <SelectItem value="auth">Auth</SelectItem>
              <SelectItem value="user">User</SelectItem>
              <SelectItem value="member">Member</SelectItem>
              <SelectItem value="payment">Payment</SelectItem>
              <SelectItem value="subscription">Subscription</SelectItem>
              <SelectItem value="system">System</SelectItem>
              <SelectItem value="permission">Permission</SelectItem>
              <SelectItem value="audit">Audit</SelectItem>
            </SelectContent>
          </Select>
          <Select value={selectedSeverity} onValueChange={(v) => { setSelectedSeverity(v); setCurrentPage(1); }}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severities</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warning">Warning</SelectItem>
              <SelectItem value="error">Error</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Input
            type="date"
            value={dateRange.start}
            onChange={(e) => { setDateRange(prev => ({ ...prev, start: e.target.value })); setCurrentPage(1); }}
            className="w-40 text-gray-900 [color-scheme:light]"
          />
          <Input
            type="date"
            value={dateRange.end}
            onChange={(e) => { setDateRange(prev => ({ ...prev, end: e.target.value })); setCurrentPage(1); }}
            className="w-40 text-gray-900 [color-scheme:light]"
          />
          <Button variant="outline" onClick={() => { setDateRange({ start: '', end: '' }); setCurrentPage(1); }}>
            <Calendar className="w-4 h-4 mr-2" />
            Clear Dates
          </Button>
          <Button variant="outline" onClick={() => handleExport('csv')}>
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          <Button variant="outline" onClick={() => handleExport('json')}>
            <Download className="w-4 h-4 mr-2" />
            Export JSON
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <RefreshCw className="w-8 h-8 animate-spin mb-3" />
              <p>Loading audit logs...</p>
            </div>
          ) : paginatedLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-gray-400">
              <FileText className="w-10 h-10 mb-3 opacity-40" />
              <p className="font-medium">No logs found</p>
              <p className="text-sm mt-1">{logs.length > 0 ? 'Try adjusting your filters.' : 'No activity has been recorded yet.'}</p>
            </div>
          ) : (
            <ScrollArea className="h-[600px]">
              <div className="space-y-4">
                {paginatedLogs.map((log) => (
                  <div key={log.id} className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
                          {getCategoryIcon(log.category)}
                        </div>
                        <div>
                          <h4 className="font-medium text-gray-900">{log.description}</h4>
                          <p className="text-sm text-gray-600">
                            {log.userName} ({log.userEmail}) • {new Date(log.timestamp).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <Badge className={getSeverityColor(log.severity)}>{log.severity}</Badge>
                        <Badge className={getActionColor(log.action)}>{log.action}</Badge>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">User</p>
                        <p className="font-medium text-gray-900">{log.userName}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Category</p>
                        <p className="font-medium text-gray-900 capitalize">{log.category}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">IP Address</p>
                        <p className="font-medium text-gray-900">{log.ipAddress || 'N/A'}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Target</p>
                        <p className="font-medium text-gray-900">{log.targetName || 'N/A'}</p>
                      </div>
                    </div>
                    {log.metadata && Object.keys(log.metadata).length > 0 && (
                      <div className="mt-3 p-3 bg-gray-50 rounded-lg">
                        <p className="text-sm text-gray-600 mb-1">Metadata:</p>
                        <pre className="text-xs text-gray-800 overflow-x-auto">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <Button variant="outline" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={safePage === 1}>
            Previous
          </Button>
          <span className="text-sm text-gray-600">Page {safePage} of {totalPages} ({allFiltered.length} logs)</span>
          <Button variant="outline" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={safePage === totalPages}>
            Next
          </Button>
        </div>
      )}
    </div>
  );

  const [summary, setSummary] = useState<ActivitySummary | null>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);

  const loadSummary = useCallback(async () => {
    setIsLoadingSummary(true);
    try {
      const startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
      const endDate = new Date().toISOString();
      const activitySummary = await auditService.getActivitySummary(startDate, endDate);
      setSummary(activitySummary);
    } catch (error) {
      toast({ title: 'Error', description: 'Failed to load activity summary', variant: 'destructive' });
    } finally {
      setIsLoadingSummary(false);
    }
  }, []);

  const renderSummaryTab = () => {
    if (isLoadingSummary) {
      return (
        <Card>
          <CardContent className="p-6 text-center">
            <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
            <p className="text-gray-600">Loading activity summary...</p>
          </CardContent>
        </Card>
      );
    }

    if (!summary) return (
      <Card>
        <CardContent className="p-6 text-center">
          <p className="text-gray-500">Click Refresh to load the activity summary.</p>
        </CardContent>
      </Card>
    );

    return (
      <div className="space-y-6 min-w-0">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Actions</CardTitle>
              <BarChart3 className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums tracking-tight">{summary.totalActions}</div>
              <p className="text-xs text-gray-600 mt-1">Last 30 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Unique Users</CardTitle>
              <User className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums tracking-tight">{summary.uniqueUsers}</div>
              <p className="text-xs text-gray-600 mt-1">Active users</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Top Category</CardTitle>
              <TrendingUp className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums tracking-tight">
                {Object.entries(summary.actionsByCategory)
                  .sort(([,a], [,b]) => b - a)[0]?.[0] || 'N/A'}
              </div>
              <p className="text-xs text-gray-600 mt-1">Most active</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Daily Average</CardTitle>
              <Calendar className="h-4 w-4 text-amber-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tabular-nums tracking-tight">
                {Math.round(summary.totalActions / 30)}
              </div>
              <p className="text-xs text-gray-600 mt-1">Actions per day</p>
            </CardContent>
          </Card>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Actions by Category</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {Object.entries(summary.actionsByCategory)
                  .sort(([,a], [,b]) => b - a)
                  .map(([category, count]) => (
                    <div key={category} className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium text-gray-900 capitalize">{category}</span>
                        <span className="text-gray-600">{count} actions</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${(count / summary.totalActions) * 100}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Top Active Users</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {summary.topUsers.slice(0, 5).map((user, index) => (
                  <div key={user.userId} className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <span className="text-sm font-medium text-blue-600">{index + 1}</span>
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{user.userName}</p>
                        <p className="text-sm text-gray-600">{user.actionCount} actions</p>
                      </div>
                    </div>
                    <Badge variant="outline">{user.actionCount}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Audit Logs & Activity Tracking</h2>
          <p className="text-gray-600 mt-1">
            Comprehensive audit trail and activity monitoring
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={loadAuditLogs}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      <Tabs defaultValue="logs" onValueChange={(v) => { if (v === 'summary' && !summary) loadSummary(); }}>
        <TabsList className="w-full overflow-x-auto flex-nowrap justify-start">
          <TabsTrigger value="logs">Audit Logs ({logs.length})</TabsTrigger>
          <TabsTrigger value="summary">Activity Summary</TabsTrigger>
        </TabsList>

        <TabsContent value="logs" className="mt-6">
          {renderLogsTab()}
        </TabsContent>

        <TabsContent value="summary" className="mt-6">
          {renderSummaryTab()}
        </TabsContent>
      </Tabs>
    </div>
  );
};
