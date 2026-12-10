import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { FileDropTarget, checkUpload } from '@/components/ui/file-drop';
import { Upload, FileText, Trash2, CheckCircle, Loader2, ClipboardList } from 'lucide-react';
import { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';
import { toast } from 'sonner';
import { User } from '@/types';

interface KycApplicationFormProps {
  user: User;
  onSubmitted: () => void;
}

interface UploadedDoc {
  file: File;
  type: string;
  preview: string;
}

export const KycApplicationForm = ({ user, onSubmitted }: KycApplicationFormProps) => {
  const isInstitutional = user.membershipCategory === 'institutional';
  const isStudent = user.membershipTier === 'student';
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadedDocs, setUploadedDocs] = useState<UploadedDoc[]>([]);

  // Individual fields
  const [indForm, setIndForm] = useState({
    province: '',
    district: '',
    gender: '',
    nrcNumber: '',
    dateOfBirth: '',
    employmentStatus: 'employed',
    currentEmployer: '',
    employerAddress: '',
    jobTitle: '',
    dutyStation: '',
    areasOfSpecialization: '',
    professionalQualifications: '',
    supervisorName: '',
    supervisorPosition: '',
    supervisorPhone: '',
    supervisorEmail: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    preferredCommunication: 'email',
    consentDataProcessing: false,
    consentCommunication: false,
  });

  // Institutional fields
  const [instForm, setInstForm] = useState({
    province: '',
    district: '',
    organization: user.organization || '',
    dateOfEstablishment: '',
    organizationType: '',
    ownership: '',
    location: '',
    areaOfCoverage: '',
    languagesUsed: '',
    postalAddress: '',
    phone: user.phone || '',
    landline: '',
    fax: '',
    contactPerson: `${user.firstName} ${user.lastName}`,
    contactPersonPosition: '',
    registrationNumber: '',
    website: '',
    mediaPlatformType: '',
    numberOfStaff: '',
    secondaryContactName: '',
    secondaryContactPhone: '',
    secondaryContactEmail: '',
    preferredCommunication: 'email',
    consentDataProcessing: false,
    consentCommunication: false,
  });

  const requiredDocTypes: Record<string, string[]> = {
    individual: [
      'NRC / Passport (id_proof)',
      'Passport Photo (photo)',
      'CV / Resume (cv_resume)',
      'Recommendation Letter (recommendation_letter)',
    ],
    student: [
      'NRC / Passport (id_proof)',
      'Passport Photo (photo)',
      'Proof of Enrollment / Student ID (id_proof)',
      'Institution Endorsement Letter (recommendation_letter)',
    ],
    institutional: [
      'Certificate of Incorporation / Registration (organization_proof)',
      'Proof of Media Operation (other)',
    ],
  };

  const docTypeMapping: Record<string, string> = {
    'NRC / Passport (id_proof)': 'id_proof',
    'Passport Photo (photo)': 'photo',
    'CV / Resume (cv_resume)': 'cv_resume',
    'Recommendation Letter (recommendation_letter)': 'recommendation_letter',
    'Proof of Enrollment / Student ID (id_proof)': 'id_proof',
    'Institution Endorsement Letter (recommendation_letter)': 'recommendation_letter',
    'Certificate of Incorporation / Registration (organization_proof)': 'organization_proof',
    'Proof of Media Operation (other)': 'other',
  };

  const handleFileAdd = (e: React.ChangeEvent<HTMLInputElement>, label: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) acceptDoc(file, label);
  };
  // Chosen or dropped: the same type and size checks (they were missing here before).
  const acceptDoc = (file: File, label: string) => {
    const problem = checkUpload(file);
    if (problem) { toast.error(problem); return; }
    const docType = docTypeMapping[label] || 'other';
    setUploadedDocs(prev => {
      // Dedupe by the unique slot label, NOT the shared doc type
      // (student docs reuse id_proof / recommendation_letter across two slots).
      const filtered = prev.filter(d => d.preview !== label);
      return [...filtered, { file, type: docType, preview: label }];
    });
  };

  const handleRemoveDoc = (label: string) => {
    setUploadedDocs(prev => prev.filter(d => d.preview !== label));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const required = isInstitutional ? requiredDocTypes.institutional : isStudent ? requiredDocTypes.student : requiredDocTypes.individual;
    // Validate by unique slot label (not type) — student docs reuse types across slots.
    const uploadedLabels = uploadedDocs.map(d => d.preview);
    const missing = required.filter(label => !uploadedLabels.includes(label));
    if (missing.length > 0) {
      toast.error(`Please upload all required documents: ${missing.map(l => l.split(' (')[0]).join(', ')}`);
      return;
    }

    // Province and district are required for every category (used for regional reporting).
    const loc = isInstitutional ? instForm : indForm;
    if (!loc.province || !loc.district) {
      toast.error('Please select your province and district.');
      return;
    }
    if (!isInstitutional && !indForm.consentDataProcessing) {
      toast.error('You must consent to data processing to submit your application.');
      return;
    }
    if (isInstitutional && !instForm.consentDataProcessing) {
      toast.error('You must consent to data processing to submit your application.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Build application payload
      const basePayload = {
        userId: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone || '',
        membershipCategory: user.membershipCategory || 'individual',
        membershipTier: user.membershipTier,
        applicationType: 'new',
        status: 'submitted',
        ...(isInstitutional ? {
          province: instForm.province,
          district: instForm.district,
          organization: instForm.organization,
          dateOfEstablishment: instForm.dateOfEstablishment ? new Date(instForm.dateOfEstablishment).toISOString() : undefined,
          organizationType: instForm.organizationType,
          ownership: instForm.ownership,
          location: instForm.location,
          areaOfCoverage: instForm.areaOfCoverage,
          languagesUsed: instForm.languagesUsed,
          postalAddress: instForm.postalAddress,
          phone: instForm.phone,
          landline: instForm.landline,
          fax: instForm.fax,
          contactPerson: instForm.contactPerson,
          contactPersonPosition: instForm.contactPersonPosition,
          registrationNumber: instForm.registrationNumber,
          website: instForm.website,
          mediaPlatformType: instForm.mediaPlatformType,
          numberOfStaff: instForm.numberOfStaff ? parseInt(instForm.numberOfStaff, 10) : undefined,
          secondaryContactName: instForm.secondaryContactName,
          secondaryContactPhone: instForm.secondaryContactPhone,
          secondaryContactEmail: instForm.secondaryContactEmail,
          preferredCommunication: instForm.preferredCommunication,
          consentDataProcessing: instForm.consentDataProcessing,
          consentCommunication: instForm.consentCommunication,
        } : {
          province: indForm.province,
          district: indForm.district,
          gender: indForm.gender,
          nrcNumber: indForm.nrcNumber,
          dateOfBirth: indForm.dateOfBirth ? new Date(indForm.dateOfBirth).toISOString() : undefined,
          employmentStatus: indForm.employmentStatus,
          currentEmployer: indForm.currentEmployer,
          employerAddress: indForm.employerAddress,
          jobTitle: indForm.jobTitle,
          dutyStation: indForm.dutyStation,
          areasOfSpecialization: indForm.areasOfSpecialization,
          professionalQualifications: indForm.professionalQualifications,
          supervisorName: indForm.supervisorName,
          supervisorPosition: indForm.supervisorPosition,
          supervisorPhone: indForm.supervisorPhone,
          supervisorEmail: indForm.supervisorEmail,
          emergencyContactName: indForm.emergencyContactName,
          emergencyContactPhone: indForm.emergencyContactPhone,
          preferredCommunication: indForm.preferredCommunication,
          consentDataProcessing: indForm.consentDataProcessing,
          consentCommunication: indForm.consentCommunication,
        })
      };

      // 1. Create the application record
      const appRes = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` },
        body: JSON.stringify(basePayload),
      });
      if (!appRes.ok) {
        const err = await appRes.json().catch(() => ({}));
        throw new Error(err?.error || 'Failed to submit application');
      }
      const app = await appRes.json();

      // 2. Upload each document linked to this application
      for (const doc of uploadedDocs) {
        const fd = new FormData();
        fd.append('file', doc.file);
        fd.append('userId', user.id);
        fd.append('applicationId', app.id);
        fd.append('type', doc.type);
        // Use the slot label (e.g. "NRC / Passport") as the document name so admins
        // can tell which required slot each file satisfies (types repeat for students).
        fd.append('name', `${(doc.preview || '').split(' (')[0]} — ${doc.file.name}`);
        await fetch('/api/documents/upload', { method: 'POST', headers: { 'Authorization': `Bearer ${localStorage.getItem('authToken')}` }, body: fd });
      }

      // 3. Update user's registrationStatus to 'submitted'
      await fetch(`/api/members/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('authToken')}` },
        body: JSON.stringify({ registrationStatus: 'submitted' }),
      });

      toast.success('KYC application submitted successfully! An administrator will review your application.');
      onSubmitted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit application. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const docLabels = isInstitutional ? requiredDocTypes.institutional : isStudent ? requiredDocTypes.student : requiredDocTypes.individual;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <ClipboardList className="h-7 w-7 text-blue-600" />
        <div>
          <h2 className="text-2xl font-bold text-gray-900">KYC Application</h2>
          <p className="text-gray-600 mt-0.5">
            Complete your {isInstitutional ? 'institutional' : 'individual'} KYC application to be reviewed by our administrators.
          </p>
        </div>
      </div>

      <Alert className="border-blue-200 bg-blue-50">
        <AlertDescription className="text-blue-800 text-sm">
          All fields marked with <span className="text-red-500 font-bold">*</span> are required. Once submitted, an administrator will review your application and approve your membership. You will be notified of the outcome.
        </AlertDescription>
      </Alert>

      <form onSubmit={handleSubmit} className="space-y-6">
        {!isInstitutional ? (
          <>
            {/* Individual KYC */}
            <Card>
              <CardHeader><CardTitle>Personal Details</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Gender <span className="text-red-500">*</span></Label>
                  <Select value={indForm.gender} onValueChange={v => setIndForm(p => ({ ...p, gender: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="other">Other / Prefer not to say</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>NRC Number <span className="text-red-500">*</span></Label>
                  <Input placeholder="e.g. 123456/78/1" required value={indForm.nrcNumber} onChange={e => setIndForm(p => ({ ...p, nrcNumber: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Date of Birth <span className="text-red-500">*</span></Label>
                  <Input type="date" required value={indForm.dateOfBirth} onChange={e => setIndForm(p => ({ ...p, dateOfBirth: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Province <span className="text-red-500">*</span></Label>
                  <Select
                    value={indForm.province}
                    onValueChange={v => setIndForm(p => ({ ...p, province: v, district: '' }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                    <SelectContent>
                      {ZAMBIA_PROVINCES.map(pv => (
                        <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>District (currently based) <span className="text-red-500">*</span></Label>
                  <Select
                    value={indForm.district}
                    onValueChange={v => setIndForm(p => ({ ...p, district: v }))}
                    disabled={!indForm.province}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={indForm.province ? 'Select district' : 'Select a province first'} />
                    </SelectTrigger>
                    <SelectContent>
                      {districtsFor(indForm.province).map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Employment Status <span className="text-red-500">*</span></Label>
                  <Select value={indForm.employmentStatus} onValueChange={v => setIndForm(p => ({ ...p, employmentStatus: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="employed">Employed</SelectItem>
                      <SelectItem value="freelance">Freelance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Professional Qualifications</Label>
                  <Input placeholder="e.g. Bachelor of Journalism" value={indForm.professionalQualifications} onChange={e => setIndForm(p => ({ ...p, professionalQualifications: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Areas of Specialization</Label>
                  <Input placeholder="e.g. Broadcast, Print, Online" value={indForm.areasOfSpecialization} onChange={e => setIndForm(p => ({ ...p, areasOfSpecialization: e.target.value }))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>{isStudent ? "Institution Details" : "Employment Details"}</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{isStudent ? "School / Institution Name" : "Current Employer"} <span className="text-red-500">*</span></Label>
                  <Input required placeholder="Media house / organization name" value={indForm.currentEmployer} onChange={e => setIndForm(p => ({ ...p, currentEmployer: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>{isStudent ? "Program / Course of Study" : "Job Title"} <span className="text-red-500">*</span></Label>
                  <Input required placeholder="e.g. Senior Reporter" value={indForm.jobTitle} onChange={e => setIndForm(p => ({ ...p, jobTitle: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Employer Address</Label>
                  <Input placeholder="Employer street address" value={indForm.employerAddress} onChange={e => setIndForm(p => ({ ...p, employerAddress: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Duty Station</Label>
                  <Input placeholder="City / Town where you work" value={indForm.dutyStation} onChange={e => setIndForm(p => ({ ...p, dutyStation: e.target.value }))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Supervisor Details</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Supervisor Full Name <span className="text-red-500">*</span></Label>
                  <Input required value={indForm.supervisorName} onChange={e => setIndForm(p => ({ ...p, supervisorName: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Supervisor Position <span className="text-red-500">*</span></Label>
                  <Input required value={indForm.supervisorPosition} onChange={e => setIndForm(p => ({ ...p, supervisorPosition: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Supervisor Phone <span className="text-red-500">*</span></Label>
                  <Input required value={indForm.supervisorPhone} onChange={e => setIndForm(p => ({ ...p, supervisorPhone: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Supervisor Email <span className="text-red-500">*</span></Label>
                  <Input required type="email" value={indForm.supervisorEmail} onChange={e => setIndForm(p => ({ ...p, supervisorEmail: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Emergency Contact Name</Label>
                  <Input value={indForm.emergencyContactName} onChange={e => setIndForm(p => ({ ...p, emergencyContactName: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Emergency Contact Phone</Label>
                  <Input value={indForm.emergencyContactPhone} onChange={e => setIndForm(p => ({ ...p, emergencyContactPhone: e.target.value }))} />
                </div>
              </CardContent>
            </Card>
          </>
        ) : (
          <>
            {/* Institutional KYC */}
            <Card>
              <CardHeader><CardTitle>Institution Details</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Institution / Organisation Name <span className="text-red-500">*</span></Label>
                  <Input required value={instForm.organization} onChange={e => setInstForm(p => ({ ...p, organization: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Date Established</Label>
                  <Input type="date" value={instForm.dateOfEstablishment} onChange={e => setInstForm(p => ({ ...p, dateOfEstablishment: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Organisation Type <span className="text-red-500">*</span></Label>
                  <Select value={instForm.organizationType} onValueChange={v => setInstForm(p => ({ ...p, organizationType: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="newspaper">Newspaper</SelectItem>
                      <SelectItem value="radio">Radio Station</SelectItem>
                      <SelectItem value="television">Television Station</SelectItem>
                      <SelectItem value="online">Online / Digital Media</SelectItem>
                      <SelectItem value="magazine">Magazine</SelectItem>
                      <SelectItem value="news_agency">News Agency</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Ownership <span className="text-red-500">*</span></Label>
                  <Select value={instForm.ownership} onValueChange={v => setInstForm(p => ({ ...p, ownership: v }))}>
                    <SelectTrigger><SelectValue placeholder="Select ownership" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="private">Private</SelectItem>
                      <SelectItem value="community">Community</SelectItem>
                      <SelectItem value="church">Church / Religious</SelectItem>
                      <SelectItem value="ngo">NGO</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Location (City/Town) <span className="text-red-500">*</span></Label>
                  <Input required value={instForm.location} onChange={e => setInstForm(p => ({ ...p, location: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Province <span className="text-red-500">*</span></Label>
                  <Select
                    value={instForm.province}
                    onValueChange={v => setInstForm(p => ({ ...p, province: v, district: '' }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                    <SelectContent>
                      {ZAMBIA_PROVINCES.map(pv => (
                        <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>District <span className="text-red-500">*</span></Label>
                  <Select
                    value={instForm.district}
                    onValueChange={v => setInstForm(p => ({ ...p, district: v }))}
                    disabled={!instForm.province}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={instForm.province ? 'Select district' : 'Select a province first'} />
                    </SelectTrigger>
                    <SelectContent>
                      {districtsFor(instForm.province).map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Area of Coverage</Label>
                  <Input placeholder="e.g. Copperbelt, National" value={instForm.areaOfCoverage} onChange={e => setInstForm(p => ({ ...p, areaOfCoverage: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Languages Used</Label>
                  <Input placeholder="e.g. English, Bemba, Nyanja" value={instForm.languagesUsed} onChange={e => setInstForm(p => ({ ...p, languagesUsed: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Media Platform Type</Label>
                  <Input placeholder="e.g. FM Radio, Online News" value={instForm.mediaPlatformType} onChange={e => setInstForm(p => ({ ...p, mediaPlatformType: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Number of Staff</Label>
                  <Input type="number" min="1" value={instForm.numberOfStaff} onChange={e => setInstForm(p => ({ ...p, numberOfStaff: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Registration Number</Label>
                  <Input value={instForm.registrationNumber} onChange={e => setInstForm(p => ({ ...p, registrationNumber: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Website</Label>
                  <Input type="url" placeholder="https://" value={instForm.website} onChange={e => setInstForm(p => ({ ...p, website: e.target.value }))} />
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Postal Address <span className="text-red-500">*</span></Label>
                  <Textarea required rows={2} value={instForm.postalAddress} onChange={e => setInstForm(p => ({ ...p, postalAddress: e.target.value }))} />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Contact Information</CardTitle></CardHeader>
              <CardContent className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Contact Person <span className="text-red-500">*</span></Label>
                  <Input required value={instForm.contactPerson} onChange={e => setInstForm(p => ({ ...p, contactPerson: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Contact Person Position <span className="text-red-500">*</span></Label>
                  <Input required value={instForm.contactPersonPosition} onChange={e => setInstForm(p => ({ ...p, contactPersonPosition: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Phone <span className="text-red-500">*</span></Label>
                  <Input required type="tel" value={instForm.phone} onChange={e => setInstForm(p => ({ ...p, phone: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Landline</Label>
                  <Input type="tel" value={instForm.landline} onChange={e => setInstForm(p => ({ ...p, landline: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Secondary Contact Name</Label>
                  <Input value={instForm.secondaryContactName} onChange={e => setInstForm(p => ({ ...p, secondaryContactName: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Secondary Contact Phone</Label>
                  <Input type="tel" value={instForm.secondaryContactPhone} onChange={e => setInstForm(p => ({ ...p, secondaryContactPhone: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Secondary Contact Email</Label>
                  <Input type="email" value={instForm.secondaryContactEmail} onChange={e => setInstForm(p => ({ ...p, secondaryContactEmail: e.target.value }))} />
                </div>
              </CardContent>
            </Card>
          </>
        )}

        {/* Documents */}
        <Card>
          <CardHeader>
            <CardTitle>Required Documents</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert className="border-amber-200 bg-amber-50">
              <AlertDescription className="text-amber-800 text-sm">
                All listed documents are required. Accepted formats: PDF, JPG, PNG (max 10 MB each).
              </AlertDescription>
            </Alert>
            <div className="space-y-3">
              {docLabels.map(label => {
                const docType = docTypeMapping[label];
                const uploaded = uploadedDocs.find(d => d.preview === label);
                return (
                  <FileDropTarget key={label} onFile={(f) => acceptDoc(f, label)} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <FileText className="w-5 h-5 text-gray-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 truncate">{label.split(' (')[0]}</p>
                        {uploaded && (
                          <p className="text-xs text-green-600 font-medium truncate">{uploaded.file.name}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {uploaded ? (
                        <>
                          <Badge className="bg-green-100 text-green-800 text-xs">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Attached
                          </Badge>
                          <Button type="button" size="sm" variant="ghost" className="text-red-500 hover:text-red-700 p-1" onClick={() => handleRemoveDoc(label)}>
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </>
                      ) : (
                        <>
                        <label className="cursor-pointer">
                          <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={e => handleFileAdd(e, label)} />
                          <Button type="button" size="sm" variant="outline" asChild>
                            <span>
                              <Upload className="w-3 h-3 mr-1" />
                              Upload
                            </span>
                          </Button>
                        </label>
                        <p className="text-[10px] text-gray-400 mt-1">Accepted: PDF, PNG, JPEG · Max 10MB</p>
                        </>
                      )}
                    </div>
                  </FileDropTarget>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Consent */}
        <Card>
          <CardHeader><CardTitle>Consent & Declaration</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="consentData"
                className="mt-1"
                checked={isInstitutional ? instForm.consentDataProcessing : indForm.consentDataProcessing}
                onChange={e => isInstitutional
                  ? setInstForm(p => ({ ...p, consentDataProcessing: e.target.checked }))
                  : setIndForm(p => ({ ...p, consentDataProcessing: e.target.checked }))
                }
                required
              />
              <label htmlFor="consentData" className="text-sm text-gray-700 cursor-pointer">
                <span className="font-semibold">I consent to MISA Zambia processing my personal data</span> for membership administration purposes in accordance with applicable data protection laws. <span className="text-red-500">*</span>
              </label>
            </div>
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="consentComm"
                className="mt-1"
                checked={isInstitutional ? instForm.consentCommunication : indForm.consentCommunication}
                onChange={e => isInstitutional
                  ? setInstForm(p => ({ ...p, consentCommunication: e.target.checked }))
                  : setIndForm(p => ({ ...p, consentCommunication: e.target.checked }))
                }
              />
              <label htmlFor="consentComm" className="text-sm text-gray-700 cursor-pointer">
                I agree to receive membership-related communications from MISA Zambia via email and/or SMS.
              </label>
            </div>
            <Separator />
            <p className="text-xs text-gray-500 leading-relaxed">
              I declare that all information provided in this application is true and accurate to the best of my knowledge. I understand that providing false information may result in the rejection or cancellation of my membership.
            </p>
          </CardContent>
        </Card>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="w-full h-12 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold shadow-lg text-base"
        >
          {isSubmitting ? (
            <><Loader2 className="mr-2 h-5 w-5 animate-spin" /> Submitting Application...</>
          ) : (
            'Submit KYC Application'
          )}
        </Button>
      </form>
    </div>
  );
};
