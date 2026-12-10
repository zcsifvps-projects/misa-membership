import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataPagination } from '@/components/ui/data-pagination';
import { useServerPagination } from '@/hooks/usePagination';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateOverview } from '@/components/dashboard/overviewQueries';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { DraftReminders } from '@/components/DraftReminders';
import { AWAITING_REVIEW_STATUSES } from '@/components/dashboard/AwaitingReviewCard';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from '@/components/ui/use-toast';
import {
  UserCheck,
  UserX,
  Clock,
  FileText,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Eye,
  Download,
  RefreshCw,
  Filter,
  Search,
  Calendar,
  Building,
  Mail,
  Phone,
  MapPin,
  Info,
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { RegistrationApplication, RegistrationStatus, DocumentStatus } from '@/types';

interface RegistrationApprovalProps {
  /** Open this application for review on arrival (clicked in the overview Review Queue). */
  initialApplicationId?: string;
}

export const RegistrationApproval = ({ initialApplicationId }: RegistrationApprovalProps = {}) => {
  const [selectedApplication, setSelectedApplication] = useState<RegistrationApplication | null>(null);
  // 'awaiting' = the whole review queue (Pending + Under Review). It is what the Pending Approvals card counts
  // and what the dashboard's Applications Awaiting Review card lists.
  const [activeTab, setActiveTab] = useState<RegistrationStatus | 'awaiting'>('awaiting');
  const [searchTerm, setSearchTerm] = useState('');
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [reactivateDialogOpen, setReactivateDialogOpen] = useState(false);
  const [reactivateNotes, setReactivateNotes] = useState('');
  const [infoDialogOpen, setInfoDialogOpen] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ id: string; fileName: string; name: string; mimeType?: string } | null>(null);
  // Per-document links that expire in 15 minutes. The session token must never travel in a URL.
  const [docLinks, setDocLinks] = useState<Record<string, string>>({});
  useEffect(() => {
    const ids = (selectedApplication?.documents || []).map((d) => d.id);
    if (ids.length === 0) { setDocLinks({}); return; }
    let cancelled = false;
    const load = () => memberService.getDocumentLinks(ids)
      .then((links) => { if (!cancelled) setDocLinks(links); })
      .catch(() => { if (!cancelled) setDocLinks({}); });
    load();
    const timer = setInterval(load, 10 * 60 * 1000); // refreshed before the 15 minutes run out
    return () => { cancelled = true; clearInterval(timer); };
  }, [selectedApplication]);
  const [infoNotes, setInfoNotes] = useState('');

  // The tab and the search are applied on the server and only one page is fetched. Changing either goes back
  // to page 1; moving between pages keeps both.
  const [debouncedSearch, setDebouncedSearch] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebouncedSearch(searchTerm.trim()), 300); return () => clearTimeout(t); }, [searchTerm]);
  const listFilters = useMemo(() => ({
    status: activeTab === 'awaiting' ? AWAITING_REVIEW_STATUSES : activeTab,
    q: debouncedSearch || undefined,
  }), [activeTab, debouncedSearch]);
  const fetchPage = useCallback(
    (page: number, pageSize: number) => memberService.getRegistrationApplicationsPage({ ...listFilters, page, pageSize }),
    [listFilters],
  );
  const list = useServerPagination<RegistrationApplication>(fetchPage, { resetKey: JSON.stringify(listFilters), storageKey: 'approvals' });
  const filteredApplications = list.items;
  const isLoading = list.initialLoading;
  const queryClient = useQueryClient();
  // Every reload follows a change (review started, approved, rejected, info requested, reactivated) or a manual
  // refresh, so the overview Review Queue and Recent Activity are marked out of date at the same time.
  const loadApplications = useCallback((o?: { silent?: boolean }) => { list.reload(o); invalidateOverview(queryClient); }, [list.reload, queryClient]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (list.error) toast({ title: 'Error', description: 'Failed to load registration applications', variant: 'destructive' });
  }, [list.error]);

  const handleReview = async (application: any) => {
    setSelectedApplication(application);
    // Opening a 'submitted' application to review moves it to Under Review.
    if (application.status === 'submitted') {
      try {
        await memberService.setApplicationUnderReview(application.id);
        toast({
          title: 'Application Under Review',
          description: `${application.firstName} ${application.lastName}'s application has been moved to Under Review and the applicant has been notified.`,
        });
        loadApplications();
      } catch {
        toast({
          title: 'Could not update status',
          description: 'The application opened, but its status could not be set to Under Review.',
          variant: 'destructive',
        });
      }
    }
  };

  const handleApprove = async (applicationId: string) => {
    try {
      const approved = await memberService.approveRegistrationApplication(applicationId, 'admin-1', 'Application approved');
      if (!approved) {
        throw new Error('Approval did not return an updated application');
      }
      toast({
        title: 'Application Approved',
        description: 'The registration application has been approved',
      });
      // Refresh the applications list
      await loadApplications();
      // Clear the selected application
      setSelectedApplication(null);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to approve application',
        variant: 'destructive',
      });
    }
  };

  const handleReject = async () => {
    if (!selectedApplication || !rejectReason.trim()) {
      toast({
        title: 'Error',
        description: 'Please provide a rejection reason',
        variant: 'destructive',
      });
      return;
    }

    try {
      const rejected = await memberService.rejectRegistrationApplication(
        selectedApplication.id,
        'admin-1',
        rejectReason
      );
      if (!rejected) {
        throw new Error('Rejection did not return an updated application');
      }
      toast({
        title: 'Application Rejected',
        description: 'The registration application has been rejected',
      });
      setRejectDialogOpen(false);
      setRejectReason('');
      setSelectedApplication(null);
      loadApplications();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to reject application',
        variant: 'destructive',
      });
    }
  };

  const handleRequestInfo = async () => {
    if (!selectedApplication || !infoNotes.trim()) {
      toast({
        title: 'Error',
        description: 'Please provide notes for the information request',
        variant: 'destructive',
      });
      return;
    }

    try {
      const updated = await memberService.requestAdditionalInfo(selectedApplication.id, infoNotes);
      if (!updated) {
        throw new Error('Additional info request did not update the application');
      }
      toast({
        title: 'Information Requested',
        description: 'Additional information has been requested from the applicant',
      });
      setInfoDialogOpen(false);
      setInfoNotes('');
      setSelectedApplication(null);
      loadApplications();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to request additional information',
        variant: 'destructive',
      });
    }
  };

  const handleReactivate = async () => {
    if (!selectedApplication) return;

    try {
      const reactivated = await memberService.reactivateRegistrationApplication(selectedApplication.id, 'admin-1', reactivateNotes);
      if (!reactivated) {
        throw new Error('Reactivation did not return an updated application');
      }
      toast({
        title: 'Application Reactivated',
        description: 'The registration application has been reactivated for review',
      });
      setReactivateDialogOpen(false);
      setReactivateNotes('');
      setSelectedApplication(null);
      loadApplications();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to reactivate application',
        variant: 'destructive',
      });
    }
  };

  const getStatusBadge = (status: RegistrationStatus) => {
    const variants = {
      draft: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
      submitted: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      under_review: 'bg-purple-100 text-purple-800 hover:bg-purple-100',
      approved: 'bg-green-100 text-green-800 hover:bg-green-100',
      rejected: 'bg-red-100 text-red-800 hover:bg-red-100',
      requires_info: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
    };
    const icons = {
      draft: <FileText className="w-3 h-3" />,
      submitted: <Clock className="w-3 h-3" />,
      under_review: <RefreshCw className="w-3 h-3 animate-spin" />,
      approved: <CheckCircle className="w-3 h-3" />,
      rejected: <XCircle className="w-3 h-3" />,
      requires_info: <AlertTriangle className="w-3 h-3" />,
    };
    return (
      <Badge className={variants[status]}>
        {icons[status]}
        <span className="ml-1 capitalize">{status.replace('_', ' ')}</span>
      </Badge>
    );
  };

  const getDocumentStatusBadge = (status: DocumentStatus) => {
    const variants = {
      pending: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      verified: 'bg-green-100 text-green-800 hover:bg-green-100',
      rejected: 'bg-red-100 text-red-800 hover:bg-red-100',
      expired: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
    };
    return <Badge className={variants[status]}>{status}</Badge>;
  };

  // Arriving from the overview Review Queue: open that application exactly as the Review button does.
  useEffect(() => {
    if (!initialApplicationId) return;
    let alive = true;
    memberService.getRegistrationApplication(initialApplicationId).then((app) => { if (alive && app) handleReview(app); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialApplicationId]);

  const ApplicationCard = ({ application }: { application: RegistrationApplication }) => (
    <Card>
      <CardContent className="p-6">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-2 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 shrink-0 bg-blue-100 rounded-full flex items-center justify-center">
              <span className="text-sm font-semibold text-blue-600">
                {application.firstName[0]}{application.lastName[0]}
              </span>
            </div>
            <div className="overflow-hidden">
              <h4 className="font-semibold text-gray-900 truncate">
                {application.firstName} {application.lastName}
              </h4>
              <p className="text-xs text-gray-600 truncate">{application.email}</p>
            </div>
          </div>
          <div className="self-start">
            {getStatusBadge(application.status)}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 mb-4 text-xs">
          <div className="flex items-center gap-2 truncate">
            <Building className="w-3.5 h-3.5 shrink-0 text-gray-400" />
            <span className="text-gray-700 truncate">{application.organization || 'Individual'}</span>
          </div>
          <div className="flex items-center gap-2 truncate">
            <Calendar className="w-3.5 h-3.5 shrink-0 text-gray-400" />
            <span className="text-gray-700 truncate">
              {new Date(application.submittedAt).toLocaleDateString()}
            </span>
          </div>
          {application.phone && (
            <div className="flex items-center gap-2 truncate">
              <Phone className="w-3.5 h-3.5 shrink-0 text-gray-400" />
              <span className="text-gray-700 truncate">{application.phone}</span>
            </div>
          )}
          {application.city && (
            <div className="flex items-center gap-2 truncate">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-gray-400" />
              <span className="text-gray-700 truncate">{application.city}, {application.country}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2 mb-4 flex-wrap">
          <Badge variant="outline" className="capitalize text-[10px]">
            {application.membershipCategory}
          </Badge>
          <Badge variant="outline" className="capitalize text-[10px]">
            {application.membershipTier}
          </Badge>
        </div>

        <div className="flex flex-col xl:flex-row gap-2">
          <Button
            size="sm"
            onClick={() => handleReview(application)}
            className="flex-1 text-xs"
          >
            <Eye className="w-3.5 h-3.5 mr-1" />
            Review
          </Button>
          {(application.status === 'submitted' || application.status === 'under_review') && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSelectedApplication(application);
                setInfoDialogOpen(true);
              }}
              className="flex-1 text-xs"
            >
              <Info className="w-3.5 h-3.5 mr-1" />
              Request Info
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );

  const ApplicationDetail = () => {
    if (!selectedApplication) return null;

    return (
      <div className="space-y-6 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-gray-900">
              {selectedApplication.firstName} {selectedApplication.lastName}
            </h3>
            <p className="text-gray-600">{selectedApplication.email}</p>
          </div>
          {getStatusBadge(selectedApplication.status)}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-600">Full Name</Label>
                <p className="font-medium text-gray-900">
                  {selectedApplication.firstName} {selectedApplication.lastName}
                </p>
              </div>
              <div>
                <Label className="text-gray-600">Email</Label>
                <p className="font-medium text-gray-900">{selectedApplication.email}</p>
              </div>
              {selectedApplication.membershipCategory === 'individual' ? (
                <>
                  <div>
                    <Label className="text-gray-600">Gender</Label>
                    <p className="font-medium text-gray-900 capitalize">{selectedApplication.gender || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">NRC Number</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.nrcNumber || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">{selectedApplication.membershipTier === 'student' ? 'School / Institution' : 'Current Employer'}</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.currentEmployer || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">{selectedApplication.membershipTier === 'student' ? 'Course of Study' : 'Job Title'}</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.jobTitle || 'N/A'}</p>
                  </div>
                  {selectedApplication.membershipTier === 'student' && (
                    <div>
                      <Label className="text-gray-600">Expected Graduation</Label>
                      <p className="font-medium text-gray-900">
                        {selectedApplication.expectedGraduation
                          ? new Date(selectedApplication.expectedGraduation).toLocaleDateString()
                          : 'Not provided'}
                      </p>
                    </div>
                  )}
                  <div>
                    <Label className="text-gray-600">Province / District</Label>
                    <p className="font-medium text-gray-900">
                      {[selectedApplication.province, selectedApplication.district].filter(Boolean).join(' / ') || 'N/A'}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-gray-600">{selectedApplication.membershipTier === 'student' ? 'Academic Supervisor' : 'Supervisor'}</Label>
                    <p className="font-medium text-gray-900">
                      {selectedApplication.supervisorName} ({selectedApplication.supervisorPosition}) - {selectedApplication.supervisorEmail}
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <Label className="text-gray-600">Institution Name</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.organization}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">Date established</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.dateOfEstablishment || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">Organization Type</Label>
                    <p className="font-medium text-gray-900 capitalize">{selectedApplication.organizationType || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">Ownership</Label>
                    <p className="font-medium text-gray-900 capitalize">{selectedApplication.ownership || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">Province / District</Label>
                    <p className="font-medium text-gray-900">
                      {[selectedApplication.province, selectedApplication.district].filter(Boolean).join(' / ') || 'N/A'}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-gray-600">Contact Person</Label>
                    <p className="font-medium text-gray-900">
                      {selectedApplication.contactPerson} ({selectedApplication.contactPersonPosition})
                    </p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-gray-600">Postal Address</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.postalAddress || 'N/A'}</p>
                  </div>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Membership Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-gray-600">Category</Label>
                <p className="font-medium text-gray-900 capitalize">
                  {selectedApplication.membershipCategory}
                </p>
              </div>
              <div>
                <Label className="text-gray-600">Tier</Label>
                <p className="font-medium text-gray-900 capitalize">
                  {selectedApplication.membershipTier}
                </p>
              </div>
              <div>
                <Label className="text-gray-600">Submitted</Label>
                <p className="font-medium text-gray-900">
                  {new Date(selectedApplication.submittedAt).toLocaleString()}
                </p>
              </div>
              {selectedApplication.reviewedAt && (
                <div>
                  <Label className="text-gray-600">Reviewed</Label>
                  <p className="font-medium text-gray-900">
                    {new Date(selectedApplication.reviewedAt).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Documents</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {selectedApplication.documents.map((doc) => (
                <div key={doc.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                  <div className="flex items-center gap-3">
                    <FileText className="w-5 h-5 text-gray-400" />
                    <div>
                      <p className="font-medium text-gray-900">{doc.name}</p>
                      <p className="text-sm text-gray-600">{doc.fileSizeFormatted}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {getDocumentStatusBadge(doc.status)}
                    <Button size="sm" variant="ghost" title="View" onClick={() => setPreviewDoc({ id: doc.id, fileName: doc.fileName, name: doc.name, mimeType: doc.mimeType })}>
                      <Eye className="w-4 h-4" />
                    </Button>
                    <a href={`/api/documents/file/${doc.id}?ft=${docLinks[doc.id] || ''}`} download title="Download" className="inline-flex items-center justify-center h-8 w-8 rounded-md hover:bg-gray-100 text-gray-600">
                      <Download className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {selectedApplication.notes && (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-gray-700">{selectedApplication.notes}</p>
            </CardContent>
          </Card>
        )}

        {(selectedApplication.status === 'submitted' || selectedApplication.status === 'under_review') && (
          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              onClick={() => handleApprove(selectedApplication.id)}
              className="flex-1 bg-green-600 hover:bg-green-700 font-bold py-6 text-sm"
            >
              <UserCheck className="w-5 h-5 mr-2" />
              Approve KYC & Create Account
            </Button>
            <Button
              onClick={() => setRejectDialogOpen(true)}
              variant="outline"
              className="flex-1 text-red-600 border-red-600 hover:bg-red-50 py-6"
            >
              <UserX className="w-5 h-5 mr-2" />
              Reject Application
            </Button>
          </div>
        )}

        {selectedApplication.status === 'rejected' && (
          <div className="flex gap-3">
            <Button
              onClick={() => setReactivateDialogOpen(true)}
              variant="outline"
              className="flex-1 text-blue-600 border-blue-600 hover:bg-blue-50 py-6"
            >
              <RefreshCw className="w-5 h-5 mr-2" />
              Reactivate Application
            </Button>
          </div>
        )}

        {selectedApplication.status === 'approved' && (
          <div className="space-y-4">
            <Alert className="bg-green-50 border-green-200">
              <CheckCircle className="h-4 w-4 text-green-600" />
              <AlertDescription className="text-green-800 font-medium">
                This application has been approved. Once payment is completed, the membership certificate is generated automatically using the member profile name.
              </AlertDescription>
            </Alert>
          </div>
        )}

        {selectedApplication.rejectionReason && (
          <Alert>
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>Rejection Reason:</strong> {selectedApplication.rejectionReason}
            </AlertDescription>
          </Alert>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      <DraftReminders />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Registration Approvals</h2>
          <p className="text-gray-600 mt-1">
            Review and manage membership registration applications
          </p>
        </div>
        <Button variant="outline" onClick={() => loadApplications()}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as RegistrationStatus | 'awaiting')}>
        <TabsList className="w-full overflow-x-auto flex-nowrap justify-start">
          <TabsTrigger value="awaiting">Awaiting Review</TabsTrigger>
          <TabsTrigger value="submitted">Pending</TabsTrigger>
          <TabsTrigger value="under_review">Under Review</TabsTrigger>
          <TabsTrigger value="approved">Approved</TabsTrigger>
          <TabsTrigger value="rejected">Rejected</TabsTrigger>
          <TabsTrigger value="requires_info">Requires Info</TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-6">
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <Input
                  placeholder="Search applications..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                />
              </div>

              <div className={`transition-opacity duration-150 lg:max-h-[calc(100vh-340px)] lg:overflow-y-auto lg:pr-1 ${list.loading && !isLoading ? 'opacity-60' : ''}`} aria-busy={list.loading || undefined}>
                <div className="space-y-4">
                  {isLoading ? (
                    <div className="text-center py-8">
                      <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto mb-3" />
                      <p className="text-gray-600">Loading applications...</p>
                    </div>
                  ) : filteredApplications.length === 0 ? (
                    <div className="text-center py-8">
                      <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                      <p className="text-gray-600">No applications found</p>
                    </div>
                  ) : (
                    filteredApplications.map((application) => (
                      <ApplicationCard key={application.id} application={application} />
                    ))
                  )}
                </div>
              </div>
              <DataPagination {...list.pagination} busy={list.loading} itemLabel="applications" />
            </div>

            <div className="lg:col-span-2">
              {selectedApplication ? (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <CardTitle>Application Details</CardTitle>
                      <Button variant="ghost" onClick={() => setSelectedApplication(null)}>
                        Close
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ApplicationDetail />
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="p-12 text-center">
                    <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      Select an Application
                    </h3>
                    <p className="text-gray-600">
                      Choose an application from the list to view details and take action
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Application</DialogTitle>
            <DialogDescription>
              Please provide a reason for rejecting this application. This will be sent to the applicant.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Rejection Reason *</Label>
              <Textarea
                placeholder="Enter the reason for rejection..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleReject}
              className="bg-red-600 hover:bg-red-700"
            >
              Reject Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Info Dialog */}
      <Dialog open={infoDialogOpen} onOpenChange={setInfoDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request Additional Information</DialogTitle>
            <DialogDescription>
              Specify what additional information is needed from the applicant.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Notes *</Label>
              <Textarea
                placeholder="Describe what information is needed..."
                value={infoNotes}
                onChange={(e) => setInfoNotes(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInfoDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRequestInfo}>
              Request Information
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reactivate Dialog */}
      <Dialog open={reactivateDialogOpen} onOpenChange={setReactivateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reactivate Application</DialogTitle>
            <DialogDescription>
              Are you sure you want to reactivate this rejected application? It will be moved to 'Under Review'.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Reactivation Notes (Optional)</Label>
              <Textarea
                placeholder="Include any notes about this reactivation..."
                value={reactivateNotes}
                onChange={(e) => setReactivateNotes(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReactivateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleReactivate}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Reactivate Application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!previewDoc} onOpenChange={(open) => !open && setPreviewDoc(null)}>
        <DialogContent className="max-w-3xl w-[95vw] max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="truncate pr-8">{previewDoc?.name || 'Document'}</DialogTitle>
            <DialogDescription>Uploaded KYC document preview</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-auto bg-gray-50 rounded-md flex items-center justify-center min-h-[50vh]">
            {previewDoc && (
              (previewDoc.mimeType || '').startsWith('image/') ? (
                <img src={`/api/documents/file/${previewDoc.id}?ft=${docLinks[previewDoc.id] || ''}`} alt={previewDoc.name} className="max-w-full max-h-[75vh] object-contain" />
              ) : (previewDoc.mimeType === 'application/pdf' || previewDoc.fileName.toLowerCase().endsWith('.pdf')) ? (
                <iframe src={`/api/documents/file/${previewDoc.id}?ft=${docLinks[previewDoc.id] || ''}`} title={previewDoc.name} className="w-full h-[75vh]" />
              ) : (
                <div className="text-center text-gray-500 p-8">
                  <p>Preview not available for this file type.</p>
                  <a href={`/api/documents/file/${previewDoc.id}?ft=${docLinks[previewDoc.id] || ''}`} download className="text-blue-600 hover:underline mt-2 inline-block">Download instead</a>
                </div>
              )
            )}
          </div>
          <DialogFooter>
            {previewDoc && (
              <a href={`/api/documents/file/${previewDoc.id}?ft=${docLinks[previewDoc.id] || ''}`} download className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-sm">
                <Download className="w-4 h-4" /> Download
              </a>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
