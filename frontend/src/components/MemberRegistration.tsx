import { useState, useEffect } from 'react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from '@/components/ui/use-toast';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building,
  FileText,
  Upload,
  CheckCircle,
  AlertTriangle,
  Calendar,
  CreditCard,
  Shield,
  Info,
  ArrowRight,
  ArrowLeft,
  Save,
  RefreshCw,
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { MembershipCategoryConfig, RegistrationApplication, MembershipCategory, MembershipTier, DocumentType } from '@/types';

export const MemberRegistration = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [categories, setCategories] = useState<MembershipCategoryConfig[]>([]);

  // Form state
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    address: '',
    city: '',
    country: '',
    postalCode: '',
    organization: '',
    jobTitle: '',
    membershipCategory: 'individual' as MembershipCategory,
    membershipTier: 'bronze' as MembershipTier,
    bio: '',
    termsAccepted: false,
    
    // Revised Journey Base Fields
    applicationType: 'new' as 'new' | 'renewal' | 'update',
    previousMemberNumber: '',
    preferredCommunication: 'email' as 'email' | 'sms' | 'both',
    consentDataProcessing: false,
    consentCommunication: false,
    paymentMethod: '',
    paymentReference: '',
    paymentAmount: '',
    paymentDate: '',
    
    // Individual specific fields
    gender: '',
    nrcNumber: '',
    professionalQualifications: '',
    currentEmployer: '',
    employerAddress: '',
    dutyStation: '',
    areasOfSpecialization: '',
    supervisorName: '',
    supervisorPosition: '',
    supervisorPhone: '',
    supervisorLandline: '',
    supervisorEmail: '',
    employmentStatus: 'employed' as 'employed' | 'freelance',
    emergencyContactName: '',
    emergencyContactPhone: '',
    
    // Institutional specific fields
    dateOfEstablishment: '',
    location: '',
    areaOfCoverage: '',
    languagesUsed: '',
    ownership: '',
    organizationType: '',
    postalAddress: '',
    landline: '',
    fax: '',
    contactPerson: '',
    contactPersonPosition: '',
    registrationNumber: '',
    website: '',
    socialMediaHandles: '',
    secondaryContactName: '',
    secondaryContactPhone: '',
    secondaryContactEmail: '',
    mediaPlatformType: '',
    numberOfStaff: '',
  });

  const [documents, setDocuments] = useState<{ type: DocumentType; file: File | null }[]>([]);

  useEffect(() => {
    loadCategories();
  }, []);

  const loadCategories = async () => {
    try {
      const cats = await memberService.getMembershipCategories();
      setCategories(cats);
      
      // Initialize required documents for default category
      const defaultCategory = cats.find(cat => cat.category === 'individual');
      if (defaultCategory) {
        setDocuments(
          defaultCategory.requiredDocuments.map(type => ({ type, file: null }))
        );
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load membership categories',
        variant: 'destructive',
      });
    }
  };

  const handleCategoryChange = async (category: MembershipCategory) => {
    if (category === 'institutional') {
      setFormData({ ...formData, membershipCategory: category, membershipTier: 'institutional' });
    } else {
      setFormData({ ...formData, membershipCategory: category, membershipTier: 'bronze' });
    }
    
    try {
      const categoryConfig = await memberService.getMembershipCategory(category);
      if (categoryConfig) {
        // Always include payment_proof
        const requiredDocs: DocumentType[] = ['payment_proof', ...categoryConfig.requiredDocuments];
        setDocuments(
          requiredDocs.map(type => ({ type, file: null }))
        );
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to load category requirements',
        variant: 'destructive',
      });
    }
  };

  const handleFileUpload = (type: DocumentType, file: File) => {
    setDocuments(prev =>
      prev.map(doc =>
        doc.type === type ? { ...doc, file } : doc
      )
    );
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1: // Membership Selection
        if (!formData.membershipCategory || !formData.membershipTier || !formData.applicationType) return false;
        if (formData.applicationType === 'renewal' && !formData.previousMemberNumber) return false;
        return true;
        
      case 2: // Information
        if (formData.membershipCategory === 'individual') {
          return !!formData.firstName && !!formData.lastName && !!formData.email && !!formData.nrcNumber && !!formData.employmentStatus;
        } else {
          return !!formData.organization && !!formData.location && !!formData.contactPerson && !!formData.contactPersonPosition && !!formData.email;
        }
        
      case 3: // Payment & Documents
        if (!formData.paymentMethod || !formData.paymentReference || !formData.paymentAmount || !formData.paymentDate) return false;
        return documents.every(doc => {
          if (doc.type === 'recommendation_letter') {
             // enforce file if freelance
             if (formData.employmentStatus === 'freelance') return doc.file !== null;
             return true; // otherwise optional
          }
          return doc.file !== null; // all other docs mandatory
        });
        
      case 4: // Review
        return formData.termsAccepted && formData.consentDataProcessing && !!formData.preferredCommunication;
        
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(currentStep + 1);
    } else {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
    }
  };

  const handlePrevious = () => {
    setCurrentStep(currentStep - 1);
  };

  const getDocumentTypeLabel = (type: DocumentType): string => {
    const labels: Record<string, string> = {
      id_proof: 'Government ID / NRC',
      address_proof: 'Proof of Residence',
      income_proof: 'Proof of Income',
      organization_proof: 'Certificate of Incorporation',
      photo: 'Profile Photo',
      passport_photo: 'Passport Photo (2 required)',
      cv_resume: 'CV / Academic & Professional Qualifications',
      recommendation_letter: 'Recommendation Letter (for Freelancers)',
      payment_proof: 'Proof of Payment (Required)',
      certificate: 'Membership Certificate',
      other: 'Additional Document',
    };
    return labels[type] || type.replace('_', ' ');
  };

  const handleSubmit = async () => {
    if (!validateStep(4)) {
      toast({
        title: 'Validation Error',
        description: 'Please accept the declaration to proceed',
        variant: 'destructive',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      // Create registration application
      const application: Omit<RegistrationApplication, 'id' | 'submittedAt'> = {
        userId: 'current-user', // In real app, this would come from auth context
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        phone: formData.phone,
        dateOfBirth: formData.dateOfBirth,
        address: formData.address,
        city: formData.city,
        country: formData.country,
        postalCode: formData.postalCode,
        organization: formData.organization,
        jobTitle: formData.jobTitle,
        membershipCategory: formData.membershipCategory,
        membershipTier: formData.membershipTier,
        status: 'submitted',
        documents: [],
        
        // Revised Journey Base Fields
        applicationType: formData.applicationType,
        previousMemberNumber: formData.previousMemberNumber,
        preferredCommunication: formData.preferredCommunication,
        consentDataProcessing: formData.consentDataProcessing,
        consentCommunication: formData.consentCommunication,
        paymentMethod: formData.paymentMethod,
        paymentReference: formData.paymentReference,
        paymentAmount: Number(formData.paymentAmount) || 0,
        paymentDate: formData.paymentDate,
        
        // Include all expanded fields
        gender: formData.gender,
        nrcNumber: formData.nrcNumber,
        professionalQualifications: formData.professionalQualifications,
        currentEmployer: formData.currentEmployer,
        employerAddress: formData.employerAddress,
        dutyStation: formData.dutyStation,
        areasOfSpecialization: formData.areasOfSpecialization,
        supervisorName: formData.supervisorName,
        supervisorPosition: formData.supervisorPosition,
        supervisorPhone: formData.supervisorPhone,
        supervisorLandline: formData.supervisorLandline,
        supervisorEmail: formData.supervisorEmail,
        employmentStatus: formData.employmentStatus,
        emergencyContactName: formData.emergencyContactName,
        emergencyContactPhone: formData.emergencyContactPhone,
        dateOfEstablishment: formData.dateOfEstablishment,
        areaOfCoverage: formData.areaOfCoverage,
        languagesUsed: formData.languagesUsed,
        ownership: formData.ownership,
        organizationType: formData.organizationType,
        postalAddress: formData.postalAddress,
        contactPerson: formData.contactPerson,
        contactPersonPosition: formData.contactPersonPosition,
        registrationNumber: formData.registrationNumber,
        website: formData.website,
        socialMediaHandles: formData.socialMediaHandles,
        secondaryContactName: formData.secondaryContactName,
        secondaryContactPhone: formData.secondaryContactPhone,
        secondaryContactEmail: formData.secondaryContactEmail,
        mediaPlatformType: formData.mediaPlatformType,
        numberOfStaff: Number(formData.numberOfStaff) || 0,
      };

      // Upload documents first
      const uploadedDocs = await Promise.all(
        documents.map(async (doc) => {
          if (doc.file) {
            return await memberService.uploadDocument('current-user', doc.file, doc.type);
          }
          return null;
        })
      );

      // Filter out null documents
      application.documents = uploadedDocs.filter((doc): doc is NonNullable<typeof doc> => doc !== null);

      // Submit application
      await memberService.createRegistrationApplication(application);

      toast({
        title: 'Application Submitted',
        description: 'Your membership application has been submitted for review',
      });

      // Reset form
      setCurrentStep(1);
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        dateOfBirth: '',
        address: '',
        city: '',
        country: '',
        postalCode: '',
        organization: '',
        jobTitle: '',
        membershipCategory: 'individual',
        membershipTier: 'bronze',
        bio: '',
        termsAccepted: false,
        
        // Revised Journey Base Fields
        applicationType: 'new',
        previousMemberNumber: '',
        preferredCommunication: 'email',
        consentDataProcessing: false,
        consentCommunication: false,
        paymentMethod: '',
        paymentReference: '',
        paymentAmount: '',
        paymentDate: '',
        
        // Individual specific fields
        gender: '',
        nrcNumber: '',
        professionalQualifications: '',
        currentEmployer: '',
        employerAddress: '',
        dutyStation: '',
        areasOfSpecialization: '',
        supervisorName: '',
        supervisorPosition: '',
        supervisorPhone: '',
        supervisorLandline: '',
        supervisorEmail: '',
        employmentStatus: 'employed',
        emergencyContactName: '',
        emergencyContactPhone: '',
        
        // Institutional specific fields
        dateOfEstablishment: '',
        location: '',
        areaOfCoverage: '',
        languagesUsed: '',
        ownership: '',
        organizationType: '',
        postalAddress: '',
        landline: '',
        fax: '',
        contactPerson: '',
        contactPersonPosition: '',
        registrationNumber: '',
        website: '',
        socialMediaHandles: '',
        secondaryContactName: '',
        secondaryContactPhone: '',
        secondaryContactEmail: '',
        mediaPlatformType: '',
        numberOfStaff: '',
      });
      setDocuments([]);
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to submit application',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const InfoStep = () => {
    const isIndividual = formData.membershipCategory === 'individual';

    return (
      <div className="space-y-6 min-w-0">
        <div className="text-center mb-6">
          <h3 className="text-xl font-bold text-gray-900">
            {isIndividual ? 'Personal Information' : 'Institutional Information'}
          </h3>
          <p className="text-gray-600">Please provide the required details</p>
        </div>

        {isIndividual ? (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>First Name *</Label>
                <Input
                  value={formData.firstName}
                  onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                  placeholder="Enter your first name"
                />
              </div>
              <div className="space-y-2">
                <Label>Last Name *</Label>
                <Input
                  value={formData.lastName}
                  onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                  placeholder="Enter your last name"
                />
              </div>
              <div className="space-y-2">
                <Label>Gender</Label>
                <Select value={formData.gender} onValueChange={(v) => setFormData({ ...formData, gender: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select gender" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="male">Male</SelectItem>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>NRC Number *</Label>
                <Input
                  value={formData.nrcNumber}
                  onChange={(e) => setFormData({ ...formData, nrcNumber: e.target.value })}
                  placeholder="Enter NRC number"
                />
              </div>
              <div className="space-y-2">
                <Label>Email *</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter email address"
                />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Enter phone number"
                />
              </div>
              <div className="space-y-2">
                <Label>Date of Birth</Label>
                <Input
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Employment Status *</Label>
                <Select
                  value={formData.employmentStatus}
                  onValueChange={(v: 'employed' | 'freelance') => setFormData({ ...formData, employmentStatus: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="employed">Employed</SelectItem>
                    <SelectItem value="freelance">Freelance Journalist</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Emergency Contact Name</Label>
                <Input
                  value={formData.emergencyContactName}
                  onChange={(e) => setFormData({ ...formData, emergencyContactName: e.target.value })}
                  placeholder="Full name"
                />
              </div>
              <div className="space-y-2">
                <Label>Emergency Contact Phone</Label>
                <Input
                  value={formData.emergencyContactPhone}
                  onChange={(e) => setFormData({ ...formData, emergencyContactPhone: e.target.value })}
                  placeholder="Phone number"
                />
              </div>
            </div>

            <Separator className="my-6" />

            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900 border-b pb-2">Employment Information</h4>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Current Employer</Label>
                  <Input
                    value={formData.currentEmployer}
                    onChange={(e) => setFormData({ ...formData, currentEmployer: e.target.value })}
                    placeholder="Enter employer name"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Employer Address</Label>
                  <Input
                    value={formData.employerAddress}
                    onChange={(e) => setFormData({ ...formData, employerAddress: e.target.value })}
                    placeholder="Enter employer address"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Job Title</Label>
                  <Input
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    placeholder="Enter job title"
                  />
                </div>
                <div className="space-y-2">
                <Label>Duty Station</Label>
                <Input
                  value={formData.dutyStation}
                  onChange={(e) => setFormData({ ...formData, dutyStation: e.target.value })}
                  placeholder="Enter duty station"
                />
              </div>
              <div className="space-y-2">
                <Label>Areas of Specialization</Label>
                <Input
                  value={formData.areasOfSpecialization}
                  onChange={(e) => setFormData({ ...formData, areasOfSpecialization: e.target.value })}
                  placeholder="e.g. Investigative Journalism"
                />
              </div>
              </div>
              <div className="space-y-2">
                <Label>Professional Qualifications</Label>
                <Textarea
                  value={formData.professionalQualifications}
                  onChange={(e) => setFormData({ ...formData, professionalQualifications: e.target.value })}
                  placeholder="List your qualifications"
                  rows={2}
                />
              </div>
            </div>

            <Separator className="my-6" />

            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900 border-b pb-2">Supervisor Information</h4>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Supervisor Name</Label>
                  <Input
                    value={formData.supervisorName}
                    onChange={(e) => setFormData({ ...formData, supervisorName: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Supervisor Position</Label>
                  <Input
                    value={formData.supervisorPosition}
                    onChange={(e) => setFormData({ ...formData, supervisorPosition: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid md:grid-cols-2 gap-6 mt-6">
                <div className="space-y-2">
                  <Label>Supervisor Phone (Cell)</Label>
                  <Input
                    value={formData.supervisorPhone}
                    onChange={(e) => setFormData({ ...formData, supervisorPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Supervisor Landline</Label>
                  <Input
                    value={formData.supervisorLandline}
                    onChange={(e) => setFormData({ ...formData, supervisorLandline: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Supervisor Email</Label>
                  <Input
                    type="email"
                    value={formData.supervisorEmail}
                    onChange={(e) => setFormData({ ...formData, supervisorEmail: e.target.value })}
                  />
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Name of Institution *</Label>
                <Input
                  value={formData.organization}
                  onChange={(e) => setFormData({ ...formData, organization: e.target.value })}
                  placeholder="Enter institution name"
                />
              </div>
              <div className="space-y-2">
                <Label>Physical Location *</Label>
                <Input
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="Enter physical location"
                />
              </div>
              <div className="space-y-2">
                <Label>Date of Establishment</Label>
                <Input
                  type="date"
                  value={formData.dateOfEstablishment}
                  onChange={(e) => setFormData({ ...formData, dateOfEstablishment: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Official Email *</Label>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="Enter official email"
                />
              </div>
              <div className="space-y-2">
                <Label>Official Cell Phone</Label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Enter cell number"
                />
              </div>
              <div className="space-y-2">
                <Label>Landline</Label>
                <Input
                  value={formData.landline}
                  onChange={(e) => setFormData({ ...formData, landline: e.target.value })}
                  placeholder="Enter landline number"
                />
              </div>
              <div className="space-y-2">
                <Label>Fax</Label>
                <Input
                  value={formData.fax}
                  onChange={(e) => setFormData({ ...formData, fax: e.target.value })}
                  placeholder="Enter fax number"
                />
              </div>
              <div className="space-y-2">
                <Label>Type of Organisation</Label>
                <Select value={formData.organizationType} onValueChange={(v) => setFormData({ ...formData, organizationType: v })}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="community">Community</SelectItem>
                    <SelectItem value="commercial">Commercial</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Ownership</Label>
                <Input
                  value={formData.ownership}
                  onChange={(e) => setFormData({ ...formData, ownership: e.target.value })}
                  placeholder="e.g. Private, Public"
                />
              </div>
              <div className="space-y-2">
                <Label>Registration / License Number</Label>
                <Input
                  value={formData.registrationNumber}
                  onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                  placeholder="Enter registration number"
                />
              </div>
              <div className="space-y-2">
                <Label>Website</Label>
                <Input
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://"
                />
              </div>
              <div className="space-y-2">
                <Label>Social Media Handles</Label>
                <Input
                  value={formData.socialMediaHandles}
                  onChange={(e) => setFormData({ ...formData, socialMediaHandles: e.target.value })}
                  placeholder="@organization"
                />
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6 mt-6">
              <div className="space-y-2">
                <Label>Area of Coverage / Circulation</Label>
                <Input
                  value={formData.areaOfCoverage}
                  onChange={(e) => setFormData({ ...formData, areaOfCoverage: e.target.value })}
                  placeholder="e.g. National, Lusaka Province"
                />
              </div>
              <div className="space-y-2">
                <Label>Language(s) used</Label>
                <Input
                  value={formData.languagesUsed}
                  onChange={(e) => setFormData({ ...formData, languagesUsed: e.target.value })}
                  placeholder="e.g. English, Bemba, Nyanja"
                />
              </div>
              <div className="space-y-2">
                <Label>Type of Media Platform</Label>
                <Input
                  value={formData.mediaPlatformType}
                  onChange={(e) => setFormData({ ...formData, mediaPlatformType: e.target.value })}
                  placeholder="e.g. Radio, Print, Online"
                />
              </div>
              <div className="space-y-2">
                <Label>Number of Staff / Journalists</Label>
                <Input
                  type="number"
                  value={formData.numberOfStaff}
                  onChange={(e) => setFormData({ ...formData, numberOfStaff: e.target.value })}
                  placeholder="e.g. 15"
                />
              </div>
            </div>

            <Separator className="my-6" />

            <div className="space-y-4">
              <h4 className="font-semibold text-gray-900 border-b pb-2">Contact Person</h4>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Contact Person Name *</Label>
                  <Input
                    value={formData.contactPerson}
                    onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Position *</Label>
                  <Input
                    value={formData.contactPersonPosition}
                    onChange={(e) => setFormData({ ...formData, contactPersonPosition: e.target.value })}
                  />
                </div>
              </div>
              
              <div className="grid md:grid-cols-3 gap-6 mt-6">
                <div className="space-y-2">
                  <Label>Secondary Contact Name</Label>
                  <Input
                    value={formData.secondaryContactName}
                    onChange={(e) => setFormData({ ...formData, secondaryContactName: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Secondary Contact Phone</Label>
                  <Input
                    value={formData.secondaryContactPhone}
                    onChange={(e) => setFormData({ ...formData, secondaryContactPhone: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Secondary Contact Email</Label>
                  <Input
                    type="email"
                    value={formData.secondaryContactEmail}
                    onChange={(e) => setFormData({ ...formData, secondaryContactEmail: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <Separator className="my-6" />

            <div className="space-y-2">
              <Label>Postal Address</Label>
              <Textarea
                value={formData.postalAddress}
                onChange={(e) => setFormData({ ...formData, postalAddress: e.target.value })}
                placeholder="Enter postal address"
                rows={2}
              />
            </div>
          </>
        )}
      </div>
    );
  };

  const MembershipStep = () => (
    <div className="space-y-6 min-w-0">
      <div className="text-center mb-6">
        <h3 className="text-xl font-bold text-gray-900">Membership Selection</h3>
        <p className="text-gray-600">Choose your membership category and tier</p>
      </div>

      <div className="space-y-6 min-w-0">
        <div className="space-y-4 bg-blue-50 p-4 rounded-lg border border-blue-100">
          <Label className="text-blue-900">Application Type *</Label>
          <Select
            value={formData.applicationType}
            onValueChange={(v: 'new' | 'renewal' | 'update') => setFormData({ ...formData, applicationType: v })}
          >
            <SelectTrigger className="bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="new">New Membership</SelectItem>
              <SelectItem value="renewal">Membership Renewal</SelectItem>
              <SelectItem value="update">Update Details</SelectItem>
            </SelectContent>
          </Select>
          
          {formData.applicationType === 'renewal' && (
            <div className="space-y-2 mt-4 pt-4 border-t border-blue-200">
              <Label className="text-blue-900">Previous Member Number</Label>
              <Input 
                className="bg-white"
                value={formData.previousMemberNumber} 
                onChange={(e) => setFormData({...formData, previousMemberNumber: e.target.value})} 
                placeholder="e.g. MISA-2023-xxxx"
              />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <Label>Membership Category *</Label>
          <Select value={formData.membershipCategory} onValueChange={handleCategoryChange}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((category) => (
                <SelectItem key={category.category} value={category.category}>
                  {category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          {categories.find(cat => cat.category === formData.membershipCategory) && (
            <Alert>
              <AlertDescription>
                {categories.find(cat => cat.category === formData.membershipCategory)?.description}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <div className="space-y-4">
          <Label>Membership Tier *</Label>
          <Select
            value={formData.membershipTier}
            onValueChange={(v) => setFormData({ ...formData, membershipTier: v as MembershipTier })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories
                .find((cat) => cat.category === formData.membershipCategory)
                ?.availableTiers.map((tier: string) => (
                  <SelectItem key={tier} value={tier} className="capitalize">
                    {tier}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>

        {categories.find(cat => cat.category === formData.membershipCategory) && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-900 mb-2">Benefits</h4>
            <ul className="space-y-1">
              {categories.find(cat => cat.category === formData.membershipCategory)?.benefits.map((benefit, index) => (
                <li key={index} className="text-sm text-blue-800 flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );

  const PaymentDocsStep = () => {
    return (
      <div className="space-y-8">
        <div className="text-center mb-6">
          <h3 className="text-xl font-bold text-gray-900">Payment & Documents</h3>
          <p className="text-gray-600">Complete your payment and upload required documents</p>
        </div>

        {/* Payment Channels Card */}
        <Card className="bg-slate-50 border-slate-200">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-blue-600" />
              Official Payment Channels
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-sm">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">FNB Bank</p>
                <p className="text-sm font-semibold text-slate-900">AC NO: 62805828350</p>
                <p className="text-[10px] text-slate-500">Commercial Suite Branch</p>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-sm">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Mobile Money</p>
                <p className="text-sm font-semibold text-slate-900">076 4 922238</p>
                <p className="text-sm font-semibold text-slate-900 mt-1">097 6 185466</p>
              </div>
              <div className="p-3 bg-white rounded-lg border border-slate-200 shadow-sm">
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Secretariat</p>
                <p className="text-[10px] text-slate-500 mt-1">MISA House, Plot No. 3814</p>
                <p className="text-[10px] text-slate-500">Martin Mwamba Rd, Olympia Park, Lusaka</p>
              </div>
            </div>
            <Alert className="bg-blue-50 border-blue-200 text-blue-800">
              <Info className="h-4 w-4 text-blue-600" />
              <AlertDescription className="text-xs">
                Please make your payment first, then upload the proof of payment (deposit slip or screenshot) below to proceed.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        <div className="space-y-4 bg-white p-6 border rounded-lg shadow-sm">
          <h4 className="font-semibold text-gray-900 border-b pb-2">Transaction Details</h4>
          <div className="grid md:grid-cols-2 gap-6 pt-2">
            <div className="space-y-2">
              <Label>Payment Method *</Label>
              <Select value={formData.paymentMethod} onValueChange={(v) => setFormData({ ...formData, paymentMethod: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Select method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank">FNB Bank Transfer</SelectItem>
                  <SelectItem value="mobile_mtn">MTN Mobile Money</SelectItem>
                  <SelectItem value="mobile_airtel">Airtel Money</SelectItem>
                  <SelectItem value="office">Cash at Secretariat</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Transaction / Reference ID *</Label>
              <Input
                value={formData.paymentReference}
                onChange={(e) => setFormData({ ...formData, paymentReference: e.target.value })}
                placeholder="e.g. TR-20491823"
              />
            </div>
            <div className="space-y-2">
              <Label>Amount Paid (ZMW) *</Label>
              <Input
                type="number"
                value={formData.paymentAmount}
                onChange={(e) => setFormData({ ...formData, paymentAmount: e.target.value })}
                placeholder="e.g. 500"
              />
            </div>
            <div className="space-y-2">
              <Label>Date of Payment *</Label>
              <Input
                type="date"
                value={formData.paymentDate}
                onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="space-y-6 min-w-0">
          <div className="space-y-4">
            <h4 className="font-semibold text-gray-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-blue-600" />
              Upload Requirements
            </h4>
            
            <div className="grid gap-4">
              {/* Proof of Payment is mandatory for all */}
              <div className="p-4 border rounded-lg bg-white space-y-2">
                <Label className="flex flex-wrap justify-between items-center gap-3">
                  <span>Proof of Payment *</span>
                  <Badge variant="outline" className="text-[10px]">Required</Badge>
                </Label>
                <Input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => handleFileUpload('payment_proof', e.target.files?.[0] || null)}
                />
                {documents.find(d => d.type === 'payment_proof')?.file && (
                  <p className="text-xs text-green-600 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    {documents.find(d => d.type === 'payment_proof')?.file?.name}
                  </p>
                )}
              </div>

              {/* Other category docs */}
              {documents.filter(d => d.type !== 'payment_proof').map((doc, index) => (
                <div key={index} className="p-4 border rounded-lg bg-white space-y-2">
                  <Label className="flex flex-wrap justify-between items-center gap-3">
                    <span>{getDocumentTypeLabel(doc.type)} {doc.type !== 'recommendation_letter' ? '*' : ''}</span>
                    {doc.type !== 'recommendation_letter' ? (
                      <Badge variant="outline" className="text-[10px]">Required</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">Optional/Conditional</Badge>
                    )}
                  </Label>
                  <Input
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png"
                    onChange={(e) => handleFileUpload(doc.type, e.target.files?.[0] || null)}
                  />
                  {doc.file && (
                    <p className="text-xs text-green-600 flex items-center gap-1">
                      <CheckCircle className="w-3 h-3" />
                      {doc.file.name}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <Alert className="border-amber-200 bg-amber-50">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-xs text-amber-800">
              Max file size: 5MB. Supported formats: PDF, JPG, PNG.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  };

  const ReviewStep = () => {
    const isIndividual = formData.membershipCategory === 'individual';
    
    return (
      <div className="space-y-6 min-w-0">
        <div className="text-center mb-6">
          <h3 className="text-xl font-bold text-gray-900">Final Review</h3>
          <p className="text-gray-600">Please confirm all details are correct before submitting</p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <Card className="shadow-sm">
            <CardHeader className="py-3 bg-slate-50 border-b">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <User className="w-4 h-4 text-blue-600" />
                {isIndividual ? 'Personal Info' : 'Institutional Info'}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              {isIndividual ? (
                <>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Name:</span>
                    <span className="font-semibold text-right">{formData.firstName} {formData.lastName}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">NRC:</span>
                    <span className="font-semibold text-right">{formData.nrcNumber}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Email:</span>
                    <span className="font-semibold text-right truncate pl-2">{formData.email}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Employment:</span>
                    <span className="font-semibold text-right">{formData.currentEmployer || 'N/A'}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Employer Addr:</span>
                    <span className="font-semibold text-right truncate pl-2">{formData.employerAddress || 'N/A'}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Institution:</span>
                    <span className="font-semibold text-right">{formData.organization}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Location:</span>
                    <span className="font-semibold text-right">{formData.location}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Contact:</span>
                    <span className="font-semibold text-right">{formData.contactPerson}</span>
                  </div>
                  <div className="grid grid-cols-2 text-xs">
                    <span className="text-gray-500">Email:</span>
                    <span className="font-semibold text-right truncate pl-2">{formData.email}</span>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-sm">
            <CardHeader className="py-3 bg-slate-50 border-b">
              <CardTitle className="text-sm font-bold flex items-center gap-2">
                <Shield className="w-4 h-4 text-blue-600" />
                Membership Details
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <div className="grid grid-cols-2 text-xs">
                <span className="text-gray-500">Category:</span>
                <Badge variant="secondary" className="justify-self-end capitalize text-[10px]">{formData.membershipCategory}</Badge>
              </div>
              <div className="grid grid-cols-2 text-xs">
                <span className="text-gray-500">Tier:</span>
                <Badge variant="outline" className="justify-self-end capitalize text-[10px] border-blue-200 text-blue-700">{formData.membershipTier}</Badge>
              </div>
              <div className="grid grid-cols-2 text-xs">
                <span className="text-gray-500">Documents:</span>
                <span className="font-semibold text-right">{documents.filter(doc => doc.file).length} uploaded</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-5 space-y-4">
            <h4 className="font-semibold text-gray-900 border-b pb-2">Communication Preferences</h4>
            <div className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Preferred Communication Channel *</Label>
                  <Select
                    value={formData.preferredCommunication}
                    onValueChange={(v: 'email' | 'sms' | 'both') => setFormData({ ...formData, preferredCommunication: v })}
                  >
                    <SelectTrigger className="bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="email">Email</SelectItem>
                      <SelectItem value="sms">SMS</SelectItem>
                      <SelectItem value="both">Both Email & SMS</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <Checkbox
                  id="marketing"
                  checked={formData.consentCommunication}
                  onCheckedChange={(checked) => setFormData({ ...formData, consentCommunication: checked as boolean })}
                  className="mt-1"
                />
                <div className="space-y-1">
                  <Label htmlFor="marketing" className="text-sm cursor-pointer">
                    I consent to receiving membership updates, newsletters, and MISA Zambia related communications.
                  </Label>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 border border-blue-100 rounded-lg p-5 space-y-4">
            <div className="flex items-start gap-4">
              <Checkbox
                id="data"
                checked={formData.consentDataProcessing}
                onCheckedChange={(checked) => setFormData({ ...formData, consentDataProcessing: checked as boolean })}
                className="mt-1"
              />
              <div className="space-y-1">
                <Label htmlFor="data" className="text-sm font-bold text-slate-900 cursor-pointer">
                  Data Processing Consent *
                </Label>
                <p className="text-xs text-slate-600 leading-relaxed">
                  I consent to MISA Zambia processing my personal data for the purpose of managing my membership in accordance with the Data Protection Act.
                </p>
              </div>
            </div>
            
            <div className="flex items-start gap-4 pt-2 border-t border-blue-200">
              <Checkbox
                id="terms"
                checked={formData.termsAccepted}
                onCheckedChange={(checked) => setFormData({ ...formData, termsAccepted: checked as boolean })}
                className="mt-1"
              />
              <div className="space-y-1">
                <Label htmlFor="terms" className="text-sm font-bold text-slate-900 cursor-pointer">
                  Declaration & Code of Conduct *
                </Label>
                <p className="text-xs text-slate-600 leading-relaxed">
                  I hereby declare that the information provided is true and correct. I agree to abide by the MISA Zambia constitution, code of ethics, and professional conduct guidelines. I understand that any false declaration may lead to disqualification or cancellation of membership.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center">
        <img src="/misa-logo.png" alt="MISA Zambia Logo" className="h-20 mx-auto mb-4 object-contain" />
        <h2 className="text-3xl font-bold text-gray-900">Membership Registration</h2>
        <p className="text-gray-600 mt-2">Join our community and unlock exclusive benefits</p>
      </div>

      {/* Progress Bar */}
      <div className="flex items-center justify-between mb-8">
        {[1, 2, 3, 4].map((step) => (
          <div key={step} className="flex items-center">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium ${
                step <= currentStep
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-600'
              }`}
            >
              {step}
            </div>
            {step < 4 && (
              <div
                className={`w-24 h-1 mx-2 ${
                  step < currentStep ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              />
            )}
          </div>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>
              Step {currentStep} of 4: {['Membership Selection', 'Member Information', 'Payment & Documents', 'Review & Submit'][currentStep - 1]}
            </CardTitle>
            <Badge variant="outline">Required fields are marked with *</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[550px] pr-4">
            {currentStep === 1 && <MembershipStep />}
            {currentStep === 2 && <InfoStep />}
            {currentStep === 3 && <PaymentDocsStep />}
            {currentStep === 4 && <ReviewStep />}
          </ScrollArea>
        </CardContent>
      </Card>

      {/* Navigation Buttons */}
      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={handlePrevious}
          disabled={currentStep === 1}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Previous
        </Button>

        {currentStep < 4 ? (
          <Button onClick={handleNext}>
            Next
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Submit Application
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
};
