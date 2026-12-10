import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { SignInActivityCard, EmailNotificationsCard } from '@/components/settings/MyAccountCards';
import { useAuth } from '@/contexts/AuthContext';
import { TwoFactorCard } from '@/components/dashboard/TwoFactorCard';
import { FileDropZone, UPLOAD_HINT, checkUpload } from '@/components/ui/file-drop';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from '@/components/ui/use-toast';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building,
  Calendar,
  FileText,
  Upload,
  Download,
  Trash2,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  Edit,
  Save,
  RefreshCw,
  Shield,
  CreditCard,
  History,
  Eye,
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { DocumentPreviewDialog } from '@/components/DocumentPreviewDialog';
import { formatPhoneInput, isValidPhone, normalizePhone } from '@/utils/inputFormat';
import { User as UserType, Document, DocumentType, DocumentStatus, MembershipCategory, MembershipTier } from '@/types';

interface MemberProfileProps {
  userId?: string;
  isOwnProfile?: boolean;
}

export const MemberProfile = ({ userId, isOwnProfile = false }: MemberProfileProps) => {
  const { user: authUser, refreshUser } = useAuth();
  const [user, setUser] = useState<UserType | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<DocumentType>('other');
  const [isUploading, setIsUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<{ id: string; title: string; fileName: string } | null>(null);
  const [activityLogs, setActivityLogs] = useState<Array<{ id: string; action: string; description: string; timestamp: string; severity: string }>>([]);

  // Form state
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    province: '',
    district: '',
    country: '',
    postalCode: '',
    dateOfBirth: '',
    organization: '',
    jobTitle: '',
    bio: '',
  });

  const loadProfile = useCallback(async () => {
    setIsLoading(true);
    try {
      const storedUserRaw = localStorage.getItem('currentUser');
      const storedUser = storedUserRaw ? JSON.parse(storedUserRaw) as UserType : null;
      const targetUserId = userId || storedUser?.id;

      if (!targetUserId) {
        setUser(storedUser);
        setDocuments([]);
        return;
      }

      const [userData, docs, logs] = await Promise.all([
        memberService.getMemberById(targetUserId),
        memberService.getDocuments(targetUserId),
        fetch(`/api/audit?userId=${encodeURIComponent(targetUserId)}&limit=20`).then(r => r.ok ? r.json() : []).catch(() => []),
      ]);
      setActivityLogs(logs);
      
      // If backend user lookup misses for own profile, use authenticated local user.
      const resolvedUser = userData || (isOwnProfile ? storedUser : null);
      setUser(resolvedUser);
      setDocuments(docs);
      
      if (resolvedUser) {
        setFormData({
          firstName: resolvedUser.firstName,
          lastName: resolvedUser.lastName,
          email: resolvedUser.email,
          phone: resolvedUser.phone || '',
          address: resolvedUser.address || '',
          city: resolvedUser.city || '',
          province: resolvedUser.province || '',
          district: resolvedUser.district || '',
          country: resolvedUser.country || '',
          postalCode: resolvedUser.postalCode || '',
          dateOfBirth: resolvedUser.dateOfBirth || '',
          organization: resolvedUser.organization || '',
          jobTitle: resolvedUser.jobTitle || '',
          bio: resolvedUser.bio || '',
        });
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load profile',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  }, [isOwnProfile, userId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const downloadDocument = async (doc: Document) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/documents/file/${doc.id}`, { headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } });
      if (!res.ok) throw new Error();
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement('a');
      a.href = url; a.download = doc.fileName || doc.name; a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast({ title: 'Could not download', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const sendPasswordLink = async () => {
    if (!user) return;
    try {
      await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: user.email }) });
      toast({ title: 'Check your email', description: `If e-mail is set up, a link to choose a new password was sent to ${user.email}.` });
    } catch {
      toast({ title: 'Could not send the link', description: 'Please try again.', variant: 'destructive' });
    }
  };

  const handleSave = async () => {
    if (!user) return;
    
    if (formData.phone.trim() && !isValidPhone(formData.phone)) {
      toast({ title: 'Check the phone number', description: 'Use a number like 097 123 4567 or +260 97 123 4567.', variant: 'destructive' });
      return;
    }
    setIsSaving(true);
    try {
      await memberService.updateMemberProfile(user.id, { ...formData, phone: normalizePhone(formData.phone) });
      toast({
        title: 'Profile Updated',
        description: 'Your profile has been updated successfully',
      });
      setIsEditing(false);
      loadProfile();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update profile',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const [fileError, setFileError] = useState('');
  // Chosen or dropped: same checks as everywhere else (type and size; the server checks the content again).
  const handleFileSelect = (file: File | null) => {
    setFileError('');
    if (!file) { setSelectedFile(null); return; }
    const problem = checkUpload(file);
    if (problem) { setSelectedFile(null); setFileError(problem); return; }
    setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile || !user) return;

    setIsUploading(true);
    try {
      await memberService.uploadDocument(user.id, selectedFile, documentType);
      toast({
        title: 'Document Uploaded',
        description: 'Your document has been uploaded successfully',
      });
      setUploadDialogOpen(false);
      setSelectedFile(null);
      setDocumentType('other');
      loadProfile();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to upload document',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    try {
      await memberService.deleteDocument(documentId);
      toast({
        title: 'Document Deleted',
        description: 'The document has been deleted',
      });
      loadProfile();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete document',
        variant: 'destructive',
      });
    }
  };

  const getDocumentStatusBadge = (status: DocumentStatus) => {
    const variants = {
      pending: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      verified: 'bg-green-100 text-green-800 hover:bg-green-100',
      rejected: 'bg-red-100 text-red-800 hover:bg-red-100',
      expired: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
    };
    const icons = {
      pending: <Clock className="w-3 h-3" />,
      verified: <CheckCircle className="w-3 h-3" />,
      rejected: <XCircle className="w-3 h-3" />,
      expired: <AlertTriangle className="w-3 h-3" />,
    };
    return (
      <Badge className={variants[status]}>
        {icons[status]}
        <span className="ml-1">{status}</span>
      </Badge>
    );
  };

  const getDocumentTypeLabel = (type: DocumentType) => {
    const labels = {
      id_proof: 'ID Proof',
      address_proof: 'Address Proof',
      income_proof: 'Income Proof',
      organization_proof: 'Organization Proof',
      photo: 'Profile Photo',
      other: 'Other',
    };
    return labels[type];
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 text-gray-400 animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <Card>
        <CardContent className="p-12 text-center">
          <User className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Profile Not Found</h3>
          <p className="text-gray-600">Unable to load profile information</p>
        </CardContent>
      </Card>
    );
  }


  // Everything captured in the registration form that is not already editable above, shown only when filled in.
  const u = user as unknown as Record<string, unknown>;
  const joinParts = (...parts: unknown[]) => parts.map((x) => (x == null ? '' : String(x).trim())).filter(Boolean).join(' · ');
  const registrationDetails = ([
    ['Gender', u.gender],
    ['NRC number', u.nrcNumber],
    ['Employment status', u.employmentStatus],
    ['Employer / institution', u.currentEmployer],
    ['Employer address', u.employerAddress],
    ['Duty station', u.dutyStation],
    ['Professional qualifications', u.professionalQualifications],
    ['Areas of specialisation', u.areasOfSpecialization],
    ['Supervisor', joinParts(u.supervisorName, u.supervisorPosition)],
    ['Supervisor contact', joinParts(u.supervisorPhone, u.supervisorEmail)],
    ['Emergency contact', joinParts(u.emergencyContactName, u.emergencyContactPhone)],
    ['Organisation type', u.organizationType],
    ['Ownership', u.ownership],
    ['Location', u.location],
    ['Postal address', u.postalAddress],
    ['Landline', u.landline],
    ['Website', u.website],
    ['Registration number', u.registrationNumber],
    ['Contact person', joinParts(u.contactPerson, u.contactPersonPosition)],
    ['Secondary contact', joinParts(u.secondaryContactName, u.secondaryContactPhone, u.secondaryContactEmail)],
    ['Area of coverage', u.areaOfCoverage],
    ['Number of staff', u.numberOfStaff],
  ] as Array<[string, unknown]>)
    .filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    .map(([label, v]) => [label, String(v)] as [string, string]);

  // Staff accounts (administrator, finance) are not memberships: no plan, documents, KYC fields or registration
  // details. They get their name, contact phone, role and sign-in security only.
  const isStaff = user.role === 'admin' || user.role === 'finance';
  if (isOwnProfile && isStaff) {
    const roleLabel = user.role === 'admin' ? 'Administrator' : 'Finance';
    return (
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold tracking-tight text-gray-900 sm:text-2xl">My account</h2>
            <p className="mt-1 text-sm text-gray-600">Your {roleLabel.toLowerCase()} staff account: details, sign-in security and e-mails</p>
          </div>
          <div className="flex shrink-0 gap-2">
            {isEditing ? (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={isSaving}><Save className="mr-2 h-4 w-4" />{isSaving ? 'Saving...' : 'Save Changes'}</Button>
              </>
            ) : (
              <Button onClick={() => setIsEditing(true)}><Edit className="mr-2 h-4 w-4" />Edit</Button>
            )}
          </div>
        </div>

        {authUser?.twoFactorSetupRequired && (
          <div role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p className="font-semibold">Turn on two-step sign-in to continue</p>
            <p className="mt-1">MISA requires two-step sign-in for {roleLabel.toLowerCase()} accounts. Set it up under "Two-step sign-in" below with an authenticator app (for example Google Authenticator or Microsoft Authenticator). The rest of the dashboard opens as soon as it is on.</p>
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Account</CardTitle></CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="staff-first">First name</Label>
                {isEditing ? <Input id="staff-first" value={formData.firstName} onChange={(e) => setFormData({ ...formData, firstName: e.target.value })} /> : <p className="font-medium text-gray-900">{user.firstName}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-last">Last name</Label>
                {isEditing ? <Input id="staff-last" value={formData.lastName} onChange={(e) => setFormData({ ...formData, lastName: e.target.value })} /> : <p className="font-medium text-gray-900">{user.lastName}</p>}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Email</Label>
                <p className="break-all font-medium text-gray-900">{user.email}</p>
                <p className="text-xs text-gray-500">Used to sign in. To change it, ask an administrator.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-phone">Phone</Label>
                {isEditing ? <Input id="staff-phone" type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} /> : <p className="font-medium text-gray-900">{user.phone || 'Not provided'}</p>}
              </div>
              <div className="space-y-2">
                <Label>Role</Label>
                <p className="font-medium text-gray-900">{roleLabel}</p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Last sign-in</Label>
                <p className="font-medium text-gray-900">{user.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'Never'}</p>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader><CardTitle>Password</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                <Button variant="outline" onClick={sendPasswordLink}><Shield className="mr-2 h-4 w-4" />Change password</Button>
                <p className="text-xs text-gray-500">We will e-mail you a link to choose a new password. Changing it signs you out everywhere.</p>
              </CardContent>
            </Card>
            <TwoFactorCard onChange={() => { refreshUser().catch(() => {}); }} />
          </div>
          <SignInActivityCard />
          <EmailNotificationsCard role={user.role === 'admin' ? 'admin' : 'finance'} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-gray-900 truncate">Member Profile</h2>
          <p className="text-gray-600 mt-1 text-sm">
            {isOwnProfile ? 'Manage your profile and documents' : 'View member profile'}
          </p>
        </div>
        {isOwnProfile && (
          <div className="flex gap-2 shrink-0">
            {isEditing ? (
              <>
                <Button variant="outline" onClick={() => setIsEditing(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSave} disabled={isSaving}>
                  <Save className="w-4 h-4 mr-2" />
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </Button>
              </>
            ) : (
              <Button onClick={() => setIsEditing(true)}>
                <Edit className="w-4 h-4 mr-2" />
                Edit Profile
              </Button>
            )}
          </div>
        )}
      </div>

      <Tabs defaultValue="personal">
        <TabsList className="grid h-auto w-full grid-cols-4 gap-1 sm:inline-flex sm:w-auto">
          <TabsTrigger value="personal" className="px-1 text-xs sm:px-3 sm:text-sm"><span className="sm:hidden">Personal</span><span className="hidden sm:inline">Personal Information</span></TabsTrigger>
          <TabsTrigger value="membership" className="px-1 text-xs sm:px-3 sm:text-sm"><span className="sm:hidden">Plan</span><span className="hidden sm:inline">Membership Details</span></TabsTrigger>
          <TabsTrigger value="documents" className="px-1 text-xs sm:px-3 sm:text-sm">Documents</TabsTrigger>
          <TabsTrigger value="activity" className="px-1 text-xs sm:px-3 sm:text-sm"><span className="sm:hidden">Activity</span><span className="hidden sm:inline">Activity History</span></TabsTrigger>
        </TabsList>

        <TabsContent value="personal" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>First Name</Label>
                    {isEditing ? (
                      <Input
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.firstName}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Last Name</Label>
                    {isEditing ? (
                      <Input
                        value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.lastName}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Email</Label>
                    {isEditing ? (
                      <Input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.email}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    {isEditing ? (
                      <Input
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: formatPhoneInput(e.target.value) })}
                        placeholder="097 123 4567 or +260 97 123 4567"
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.phone || 'Not provided'}</p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Date of Birth</Label>
                    {isEditing ? (
                      <Input
                        type="date"
                        value={formData.dateOfBirth}
                        onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">
                        {user.dateOfBirth ? new Date(user.dateOfBirth).toLocaleDateString() : 'Not provided'}
                      </p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Organization</Label>
                    {isEditing ? (
                      <Input
                        value={formData.organization}
                        onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.organization || 'Not provided'}</p>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Job Title</Label>
                    {isEditing ? (
                      <Input
                        value={formData.jobTitle}
                        onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.jobTitle || 'Not provided'}</p>
                    )}
                  </div>
                </div>

                <div className="md:col-span-2 space-y-4">
                  <div className="space-y-2">
                    <Label>Address</Label>
                    {isEditing ? (
                      <Input
                        value={formData.address}
                        onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.address || 'Not provided'}</p>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Province</Label>
                      {isEditing ? (
                        <Select
                          value={formData.province}
                          onValueChange={(v) => setFormData({ ...formData, province: v, district: '' })}
                        >
                          <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                          <SelectContent>
                            {ZAMBIA_PROVINCES.map((pv) => (
                              <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-gray-900 font-medium">{user.province || 'Not provided'}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>District (currently based)</Label>
                      {isEditing ? (
                        <Select
                          value={formData.district}
                          onValueChange={(v) => setFormData({ ...formData, district: v })}
                          disabled={!formData.province}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={formData.province ? 'Select district' : 'Select a province first'} />
                          </SelectTrigger>
                          <SelectContent>
                            {districtsFor(formData.province).map((d) => (
                              <SelectItem key={d} value={d}>{d}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-gray-900 font-medium">{user.district || 'Not provided'}</p>
                      )}
                    </div>
                  </div>
                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>City</Label>
                      {isEditing ? (
                        <Input
                          value={formData.city}
                          onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                        />
                      ) : (
                        <p className="text-gray-900 font-medium">{user.city || 'Not provided'}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Country</Label>
                      {isEditing ? (
                        <Input
                          value={formData.country}
                          onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                        />
                      ) : (
                        <p className="text-gray-900 font-medium">{user.country || 'Not provided'}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>Postal Code</Label>
                      {isEditing ? (
                        <Input
                          value={formData.postalCode}
                          onChange={(e) => setFormData({ ...formData, postalCode: e.target.value })}
                        />
                      ) : (
                        <p className="text-gray-900 font-medium">{user.postalCode || 'Not provided'}</p>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Bio</Label>
                    {isEditing ? (
                      <Textarea
                        value={formData.bio}
                        onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                        rows={3}
                      />
                    ) : (
                      <p className="text-gray-900 font-medium">{user.bio || 'Not provided'}</p>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {registrationDetails.length > 0 && (
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Registration details</CardTitle>
                <p className="text-sm text-gray-600">What you gave us when you applied. To correct any of this, contact MISA Zambia.</p>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2">
                  {registrationDetails.map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <Label className="text-gray-600">{label}</Label>
                      <p className="break-words font-medium text-gray-900">{value}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="membership" className="mt-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Membership Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Label className="text-gray-600">Status</Label>
                    <p className="text-lg font-semibold text-gray-900 capitalize">
                      {user.membershipStatus}
                    </p>
                  </div>
                  <Badge className={
                    user.membershipStatus === 'active' ? 'bg-green-100 text-green-800' :
                    user.membershipStatus === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                    user.membershipStatus === 'suspended' ? 'bg-red-100 text-red-800' :
                    'bg-gray-100 text-gray-800'
                  }>
                    {user.membershipStatus === 'active' ? <CheckCircle className="w-3 h-3 mr-1" /> : <Clock className="w-3 h-3 mr-1" />}
                    <span className="capitalize">{user.membershipStatus}</span>
                  </Badge>
                </div>
                <Separator />
                <div>
                  <Label className="text-gray-600">Category</Label>
                  <p className="text-lg font-semibold text-gray-900 capitalize">
                    {user.membershipCategory || '—'}
                  </p>
                </div>
                <div>
                  <Label className="text-gray-600">Tier</Label>
                  <p className="text-lg font-semibold text-gray-900 capitalize">
                    {user.membershipTier && user.membershipTier !== ('admin' as string) ? user.membershipTier : '—'}
                  </p>
                </div>
                <Separator />
                <div>
                  <Label className="text-gray-600">Member Since</Label>
                  <p className="text-gray-900 font-medium">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </p>
                </div>
                {user.registrationDate && (
                  <div>
                    <Label className="text-gray-600">Registration Date</Label>
                    <p className="text-gray-900 font-medium">
                      {new Date(user.registrationDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
                {user.approvalDate && (
                  <div>
                    <Label className="text-gray-600">Approval Date</Label>
                    <p className="text-gray-900 font-medium">
                      {new Date(user.approvalDate).toLocaleDateString()}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Account Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label className="text-gray-600">Role</Label>
                  <p className="text-lg font-semibold text-gray-900 capitalize">
                    {user.role}
                  </p>
                </div>
                <Separator />
                <div>
                  <Label className="text-gray-600">Last Login</Label>
                  <p className="text-gray-900 font-medium">
                    {user.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'Never'}
                  </p>
                </div>
                <div>
                  <Label className="text-gray-600">Last Updated</Label>
                  <p className="text-gray-900 font-medium">
                    {new Date(user.updatedAt).toLocaleString()}
                  </p>
                </div>
                <Separator />
                {isOwnProfile && (
                  <div className="space-y-2">
                    <Button variant="outline" className="w-full" onClick={sendPasswordLink}>
                      <Shield className="w-4 h-4 mr-2" />
                      Change Password
                    </Button>
                    <p className="text-xs text-gray-500">We will e-mail you a link to choose a new password. To change your e-mail address, contact MISA Zambia.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documents" className="mt-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Documents</CardTitle>
                {isOwnProfile && (
                  <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
                    <DialogTrigger asChild>
                      <Button>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Document
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Upload Document</DialogTitle>
                        <DialogDescription>
                          Upload a document to your profile. Supported formats: PDF, JPG, PNG
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label>Document Type *</Label>
                          <Select value={documentType} onValueChange={(v) => setDocumentType(v as DocumentType)}>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="id_proof">ID Proof</SelectItem>
                              <SelectItem value="address_proof">Address Proof</SelectItem>
                              <SelectItem value="income_proof">Income Proof</SelectItem>
                              <SelectItem value="organization_proof">Organization Proof</SelectItem>
                              <SelectItem value="photo">Profile Photo</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label id="profile-doc-file-label">File *</Label>
                          <FileDropZone file={selectedFile} onFile={handleFileSelect} labelledBy="profile-doc-file-label" error={fileError} />
                          <p className="text-xs text-gray-500">{UPLOAD_HINT}</p>
                          {fileError && <p role="alert" className="text-sm text-red-600">{fileError}</p>}
                          {selectedFile && (
                            <p className="text-sm text-gray-600">
                              Selected: {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                            </p>
                          )}
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setUploadDialogOpen(false)}>
                          Cancel
                        </Button>
                        <Button
                          onClick={handleUpload}
                          disabled={!selectedFile || isUploading}
                        >
                          {isUploading ? 'Uploading...' : 'Upload'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-600">No documents uploaded yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                          <FileText className="w-5 h-5 text-blue-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-gray-900 truncate max-w-[160px] sm:max-w-xs">{doc.name}</p>
                          <p className="text-xs text-gray-600 truncate">
                            {getDocumentTypeLabel(doc.type)} • {doc.fileSizeFormatted}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getDocumentStatusBadge(doc.status)}
                        <Button size="sm" variant="ghost" title="Preview document" onClick={() => setPreviewDoc({ id: doc.id, title: doc.name, fileName: doc.fileName || doc.name })}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" title="Download document" onClick={() => downloadDocument(doc)}>
                          <Download className="w-4 h-4" />
                        </Button>
                        {isOwnProfile && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteDocument(doc.id)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Activity History</CardTitle>
              <p className="text-sm text-gray-600">A record of sign-ins and changes made to {isOwnProfile ? 'your' : 'this'} account, kept for security. {isOwnProfile ? 'If you see something you do not recognise, change your password.' : ''}</p>
            </CardHeader>
            <CardContent>
              {activityLogs.length === 0 ? (
                <div className="text-center py-8">
                  <History className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-600">No activity recorded yet</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {activityLogs.map((log) => (
                    <div key={log.id} className="flex items-start gap-3">
                      <div className={`w-2 h-2 rounded-full mt-2 flex-shrink-0 ${
                        log.severity === 'error' ? 'bg-red-500' :
                        log.severity === 'warning' ? 'bg-amber-500' :
                        log.severity === 'success' ? 'bg-green-500' :
                        'bg-blue-500'
                      }`} />
                      <div className="flex-1 min-w-0 overflow-hidden">
                        <p className="text-sm font-medium text-gray-900 capitalize">{log.action.replace('.', ' ')}</p>
                        <p className="text-xs text-gray-600 break-words">{log.description}</p>
                        <p className="text-xs text-gray-500 mt-1">{new Date(log.timestamp).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <DocumentPreviewDialog
        open={!!previewDoc}
        onOpenChange={(o) => { if (!o) setPreviewDoc(null); }}
        title={previewDoc?.title || 'Document'}
        docId={previewDoc?.id}
        fileName={previewDoc?.fileName}
      />
    </div>
  );
};
