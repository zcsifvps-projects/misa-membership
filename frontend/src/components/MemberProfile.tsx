import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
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
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { User as UserType, Document, DocumentType, DocumentStatus, MembershipCategory, MembershipTier } from '@/types';

interface MemberProfileProps {
  userId?: string;
  isOwnProfile?: boolean;
}

export const MemberProfile = ({ userId, isOwnProfile = false }: MemberProfileProps) => {
  const [user, setUser] = useState<UserType | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<DocumentType>('other');
  const [isUploading, setIsUploading] = useState(false);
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

  const handleSave = async () => {
    if (!user) return;
    
    setIsSaving(true);
    try {
      await memberService.updateMemberProfile(user.id, formData);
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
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
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="personal">Personal Information</TabsTrigger>
          <TabsTrigger value="membership">Membership Details</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="activity">Activity History</TabsTrigger>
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
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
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
                    {user.membershipCategory || 'Individual'}
                  </p>
                </div>
                <div>
                  <Label className="text-gray-600">Tier</Label>
                  <p className="text-lg font-semibold text-gray-900 capitalize">
                    {user.membershipTier}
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
                    <Button variant="outline" className="w-full">
                      <Shield className="w-4 h-4 mr-2" />
                      Change Password
                    </Button>
                    <Button variant="outline" className="w-full">
                      <Mail className="w-4 h-4 mr-2" />
                      Update Email
                    </Button>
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
                          <Label>File *</Label>
                          <Input
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={handleFileSelect}
                          />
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
                        <a href={doc.url} target="_blank" rel="noreferrer" download={doc.fileName}>
                          <Button size="sm" variant="ghost" title="Download document">
                            <Download className="w-4 h-4" />
                          </Button>
                        </a>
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
    </div>
  );
};
