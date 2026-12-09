import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePageMeta } from '@/hooks/usePageMeta';
import { memberService } from '@/services/memberService';
import { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import {
  Check, CheckCircle, FileText, GraduationCap, Building2, User as UserIcon,
  Eye, EyeOff, Loader2, Trash2, Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPhoneInput, formatNrcInput, isValidPhone, isValidNrc, normalizePhone } from '@/utils/inputFormat';
import { DocumentPreviewDialog } from '@/components/DocumentPreviewDialog';

// ───────────────────────────────────────────────────────────────────────────────
// Registration wizard (replaces the old single-page Register form)
//   Step 1  Account basics: category, name, email, password. Creates a DRAFT account.
//   Step 2  Category-specific KYC (personal / student / organisation), incl. province + district.
//           Saved to localStorage as you type, so a refresh or a later sign-in resumes here.
//   Step 3  Required documents + consent + submit.
// Members who are still "draft" or "requires_info" are sent here after login.
// ───────────────────────────────────────────────────────────────────────────────

type Category = 'individual' | 'student' | 'institutional';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME = ['application/pdf', 'image/png', 'image/jpeg'];

interface DocSlot {
  key: string;
  label: string; // also written into the stored document name so admins can tell the slots apart
  type: string;
}

const DOC_SLOTS: Record<Category, DocSlot[]> = {
  individual: [
    { key: 'id', label: 'NRC / Passport', type: 'id_proof' },
    { key: 'photo', label: 'Passport Photo', type: 'photo' },
    { key: 'cv', label: 'CV / Resume', type: 'cv_resume' },
    { key: 'rec', label: 'Recommendation Letter', type: 'recommendation_letter' },
  ],
  student: [
    { key: 'id', label: 'NRC / Passport', type: 'id_proof' },
    { key: 'photo', label: 'Passport Photo', type: 'photo' },
    { key: 'enrol', label: 'Proof of Enrollment / Student ID', type: 'id_proof' },
    { key: 'endorse', label: 'Institution Endorsement Letter', type: 'recommendation_letter' },
  ],
  institutional: [
    { key: 'cert', label: 'Certificate of Incorporation / Registration', type: 'organization_proof' },
    { key: 'ops', label: 'Proof of Media Operation', type: 'other' },
  ],
};

interface KycState {
  phone: string;
  province: string;
  district: string;
  // person (individual + student)
  gender: string;
  nrcNumber: string;
  dateOfBirth: string;
  employmentStatus: string;
  professionalQualifications: string;
  areasOfSpecialization: string;
  currentEmployer: string; // students: institution name
  jobTitle: string; // students: course of study
  employerAddress: string;
  dutyStation: string;
  expectedGraduation: string; // students only
  supervisorName: string;
  supervisorPosition: string;
  supervisorPhone: string;
  supervisorEmail: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  // organisation
  organization: string;
  dateOfEstablishment: string;
  organizationType: string;
  ownership: string;
  location: string;
  areaOfCoverage: string;
  languagesUsed: string;
  mediaPlatformType: string;
  numberOfStaff: string;
  registrationNumber: string;
  website: string;
  postalAddress: string;
  contactPerson: string;
  contactPersonPosition: string;
  landline: string;
  secondaryContactName: string;
  secondaryContactPhone: string;
  secondaryContactEmail: string;
}

const EMPTY_KYC: KycState = {
  phone: '', province: '', district: '',
  gender: '', nrcNumber: '', dateOfBirth: '', employmentStatus: 'employed',
  professionalQualifications: '', areasOfSpecialization: '',
  currentEmployer: '', jobTitle: '', employerAddress: '', dutyStation: '', expectedGraduation: '',
  supervisorName: '', supervisorPosition: '', supervisorPhone: '', supervisorEmail: '',
  emergencyContactName: '', emergencyContactPhone: '',
  organization: '', dateOfEstablishment: '', organizationType: '', ownership: '', location: '',
  areaOfCoverage: '', languagesUsed: '', mediaPlatformType: '', numberOfStaff: '',
  registrationNumber: '', website: '', postalAddress: '', contactPerson: '', contactPersonPosition: '',
  landline: '', secondaryContactName: '', secondaryContactPhone: '', secondaryContactEmail: '',
};

const DATE_KEYS: (keyof KycState)[] = ['dateOfBirth', 'dateOfEstablishment', 'expectedGraduation'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const toKycValue = (key: keyof KycState, raw: unknown): string | null => {
  if (raw === null || raw === undefined || raw === '') return null;
  if (DATE_KEYS.includes(key)) {
    const s = String(raw);
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null;
  }
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
  return null;
};

const Req = () => <span className="text-red-500"> *</span>;

const Field = ({
  label, required, children, className = '',
}: { label: string; required?: boolean; children: React.ReactNode; className?: string }) => (
  <div className={`space-y-2 ${className}`}>
    <Label>{label}{required && <Req />}</Label>
    {children}
  </div>
);

const STEPS = [
  { n: 1, label: 'Account' },
  { n: 2, label: 'Your details' },
  { n: 3, label: 'Documents & submit' },
];

const RegistrationWizard = () => {
  usePageMeta({
    title: 'Apply for MISA Zambia membership | Register online',
    description: 'Create your account, enter your details and upload your documents to apply for MISA Zambia membership. Individuals, students and organisations can apply online.',
    path: '/register',
  });
  const { user, register, refreshUser, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 (account)
  const [acct, setAcct] = useState({
    category: 'individual' as Category,
    firstName: '', lastName: '', email: '', password: '', confirmPassword: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [creating, setCreating] = useState(false);
  const [step1Error, setStep1Error] = useState('');

  // Step 2 (KYC)
  const [kyc, setKyc] = useState<KycState>(EMPTY_KYC);
  const [hydrated, setHydrated] = useState(false);
  const hydratedFor = useRef<string | null>(null);
  const [infoNotes, setInfoNotes] = useState<string | null>(null);

  // Step 3 (documents + submit)
  const [files, setFiles] = useState<Record<string, File>>({});
  const [onFile, setOnFile] = useState<Record<string, boolean>>({}); // slots already stored on the server
  const [onFileIds, setOnFileIds] = useState<Record<string, string>>({}); // slot -> stored document id (for preview)
  const [preview, setPreview] = useState<{ title: string; file?: File; docId?: string; fileName?: string } | null>(null);
  const [consentData, setConsentData] = useState(false);
  const [consentComm, setConsentComm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const appIdRef = useRef<string | null>(null); // so a retry never creates a duplicate application
  const uploadedRef = useRef<Record<string, boolean>>({});

  const status = user?.registrationStatus;
  const isEditableMember = !!user && user.role !== 'admin' && (!status || status === 'draft' || status === 'requires_info');

  const category: Category = user
    ? user.membershipCategory === 'institutional'
      ? 'institutional'
      : user.membershipTier === 'student' || user.membershipCategory === 'student'
        ? 'student'
        : 'individual'
    : acct.category;

  const isOrg = category === 'institutional';
  const isStudent = category === 'student';

  // ── who is allowed here, and where they should be ──────────────────────────────
  useEffect(() => {
    if (authLoading || !user) return;
    if (user.role === 'admin') {
      navigate('/dashboard', { replace: true });
      return;
    }
    const st = user.registrationStatus;
    if (st && st !== 'draft' && st !== 'requires_info') {
      navigate('/dashboard', { replace: true });
      return;
    }
    setStep((s) => (s < 2 ? 2 : s));
  }, [authLoading, user, navigate]);

  // ── restore step 1 text (never the password) after a refresh ───────────────────
  useEffect(() => {
    try {
      const raw = localStorage.getItem('misa_wizard_step1_v1');
      if (raw) {
        const saved = JSON.parse(raw);
        setAcct((a) => ({ ...a, ...saved, password: '', confirmPassword: '' }));
      }
    } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (user) return;
    try {
      const { password, confirmPassword, ...safe } = acct;
      void password; void confirmPassword;
      localStorage.setItem('misa_wizard_step1_v1', JSON.stringify(safe));
    } catch { /* ignore */ }
  }, [acct, user]);

  // ── resume: fill step 2 from what we already know ───────────────────────────────
  const draftKey = user ? `misa_wizard_draft_v1_${user.id}` : null;

  useEffect(() => {
    if (!user || !isEditableMember || hydratedFor.current === user.id) return;
    hydratedFor.current = user.id;

    (async () => {
      let next: KycState = { ...EMPTY_KYC, contactPerson: `${user.firstName} ${user.lastName}` };
      const keys = Object.keys(EMPTY_KYC) as (keyof KycState)[];

      // 1. what the account record already has (phone, province, ...)
      const u = user as unknown as Record<string, unknown>;
      keys.forEach((k) => {
        const v = toKycValue(k, u[k]);
        if (v !== null) next[k] = v;
      });

      // 2. an earlier application, when MISA asked for more information
      if (user.registrationStatus === 'requires_info') {
        try {
          const app = await memberService.getMyApplication();
          if (app) {
            setInfoNotes(app.notes || null);
            const a = app as unknown as Record<string, unknown>;
            keys.forEach((k) => {
              const v = toKycValue(k, a[k]);
              if (v !== null) next[k] = v;
            });
          }
        } catch { /* ignore: the form still works without it */ }

        // documents already on file need not be uploaded again
        try {
          const res = await fetch(`/api/documents?userId=${user.id}`, {
            headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` },
          });
          if (res.ok) {
            const docs: { id?: string; name?: string }[] = await res.json();
            const have: Record<string, boolean> = {};
            const ids: Record<string, string> = {};
            DOC_SLOTS[category].forEach((slot) => {
              const found = docs.find((d) => (d.name || '').startsWith(`${slot.label} —`));
              if (found) { have[slot.key] = true; if (found.id) ids[slot.key] = found.id; }
            });
            setOnFile(have);
            setOnFileIds(ids);
          }
        } catch { /* ignore */ }
      }

      // 3. what they typed last time on this device wins
      try {
        const raw = draftKey ? localStorage.getItem(draftKey) : null;
        if (raw) next = { ...next, ...JSON.parse(raw) };
      } catch { /* ignore */ }

      setKyc(next);
      setHydrated(true);
    })();
  }, [user, isEditableMember, draftKey, category]);

  // auto-save step 2 as the person types
  useEffect(() => {
    if (!hydrated || !draftKey) return;
    try { localStorage.setItem(draftKey, JSON.stringify(kyc)); } catch { /* ignore */ }
  }, [kyc, hydrated, draftKey]);

  const setText = (k: keyof KycState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setKyc((p) => ({ ...p, [k]: e.target.value }));
  const setPick = (k: keyof KycState) => (v: string) => setKyc((p) => ({ ...p, [k]: v }));

  // ── validation ─────────────────────────────────────────────────────────────────
  const validateStep1 = (): string | null => {
    if (!acct.firstName.trim() || !acct.lastName.trim()) return 'Please enter your first and last name.';
    if (!EMAIL_RE.test(acct.email.trim())) return 'Please enter a valid email address.';
    if (acct.password.length < 8) return 'Password must be at least 8 characters.';
    if (acct.password !== acct.confirmPassword) return 'Passwords do not match.';
    return null;
  };

  const validateStep2 = (): string | null => {
    if (!kyc.phone.trim()) return 'Please enter your phone number.';
    if (!isValidPhone(kyc.phone)) return 'Please enter a valid phone number, for example 097 123 4567 or +260 97 123 4567.';
    if (!kyc.province || !kyc.district) return 'Please select your province and district.';
    if (isOrg) {
      if (!kyc.organization.trim()) return 'Please enter the organisation name.';
      if (!kyc.organizationType) return 'Please select the organisation type.';
      if (!kyc.ownership) return 'Please select the ownership type.';
      if (!kyc.location.trim()) return 'Please enter the location (city/town).';
      if (!kyc.postalAddress.trim()) return 'Please enter the postal address.';
      if (!kyc.contactPerson.trim() || !kyc.contactPersonPosition.trim()) return 'Please enter the contact person and their position.';
      if (kyc.secondaryContactEmail && !EMAIL_RE.test(kyc.secondaryContactEmail)) return 'The secondary contact email is not valid.';
      if (kyc.secondaryContactPhone.trim() && !isValidPhone(kyc.secondaryContactPhone)) return 'The secondary contact phone number is not valid.';
      return null;
    }
    if (!kyc.gender) return 'Please select your gender.';
    if (!kyc.nrcNumber.trim()) return 'Please enter your NRC number.';
    if (!isValidNrc(kyc.nrcNumber)) return 'Your NRC number should look like 123456/78/1.';
    if (!kyc.dateOfBirth) return 'Please enter your date of birth.';
    const dob = new Date(kyc.dateOfBirth);
    if (Number.isNaN(dob.getTime()) || dob > new Date() || dob.getFullYear() < 1900) return 'Please enter a valid date of birth.';
    if (!kyc.currentEmployer.trim()) return isStudent ? 'Please enter your school / institution.' : 'Please enter your current employer.';
    if (!kyc.jobTitle.trim()) return isStudent ? 'Please enter your course of study.' : 'Please enter your job title.';
    if (isStudent && !kyc.expectedGraduation) return 'Please enter your expected graduation date.';
    if (!kyc.supervisorName.trim() || !kyc.supervisorPosition.trim() || !kyc.supervisorPhone.trim()) {
      return isStudent ? 'Please enter your academic supervisor\'s name, position and phone.' : 'Please enter your supervisor\'s name, position and phone.';
    }
    if (!isValidPhone(kyc.supervisorPhone)) return 'Please enter a valid supervisor phone number, for example 097 123 4567.';
    if (kyc.emergencyContactPhone.trim() && !isValidPhone(kyc.emergencyContactPhone)) return 'The emergency contact phone number is not valid.';
    if (!EMAIL_RE.test(kyc.supervisorEmail.trim())) return 'Please enter a valid supervisor email.';
    return null;
  };

  // ── step 1: create the draft account ───────────────────────────────────────────
  const handleCreateAccount = async () => {
    setStep1Error('');
    const problem = validateStep1();
    if (problem) { setStep1Error(problem); return; }
    setCreating(true);
    try {
      await register({
        accountType: acct.category,
        email: acct.email.trim(),
        password: acct.password,
        firstName: acct.firstName.trim(),
        lastName: acct.lastName.trim(),
      });
      try { localStorage.removeItem('misa_wizard_step1_v1'); } catch { /* ignore */ }
      setAcct((a) => ({ ...a, password: '', confirmPassword: '' }));
      setStep(2);
      toast.success('Account created. Your progress is saved: you can sign in later and carry on where you stopped.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (/already exists|409/i.test(raw)) {
        setStep1Error('An account with this email already exists. Please sign in, or use "Forgot password?" on the login page.');
      } else if (raw && !/failed to fetch/i.test(raw)) {
        setStep1Error(raw);
      } else {
        setStep1Error('Registration failed. Please check your connection and try again.');
      }
    } finally {
      setCreating(false);
    }
  };

  // ── step 2 → 3 ─────────────────────────────────────────────────────────────────
  const handleToStep3 = () => {
    const problem = validateStep2();
    if (problem) { toast.error(problem); return; }
    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ── step 3: documents ──────────────────────────────────────────────────────────
  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>, slot: DocSlot) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!ALLOWED_MIME.includes(file.type)) { toast.error('Only PDF, PNG and JPEG files are allowed.'); return; }
    if (file.size > MAX_FILE_BYTES) { toast.error('That file is larger than 10 MB. Please choose a smaller one.'); return; }
    uploadedRef.current[slot.key] = false; // a replaced file must be uploaded again
    setFiles((p) => ({ ...p, [slot.key]: file }));
  };
  const handleRemoveFile = (slot: DocSlot) => {
    uploadedRef.current[slot.key] = false;
    setFiles((p) => { const n = { ...p }; delete n[slot.key]; return n; });
  };

  const buildPayload = useCallback(() => {
    if (!user) return {};
    const base: Record<string, unknown> = {
      userId: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: normalizePhone(kyc.phone),
      membershipCategory: user.membershipCategory || 'individual',
      membershipTier: user.membershipTier,
      applicationType: 'new',
      status: 'submitted',
      province: kyc.province,
      district: kyc.district,
      preferredCommunication: 'email',
      consentDataProcessing: consentData,
      consentCommunication: consentComm,
    };
    const iso = (d: string) => (d ? new Date(d).toISOString() : undefined);
    if (isOrg) {
      return {
        ...base,
        organization: kyc.organization.trim(),
        dateOfEstablishment: iso(kyc.dateOfEstablishment),
        organizationType: kyc.organizationType,
        ownership: kyc.ownership,
        location: kyc.location.trim(),
        areaOfCoverage: kyc.areaOfCoverage,
        languagesUsed: kyc.languagesUsed,
        postalAddress: kyc.postalAddress.trim(),
        landline: kyc.landline,
        contactPerson: kyc.contactPerson.trim(),
        contactPersonPosition: kyc.contactPersonPosition.trim(),
        registrationNumber: kyc.registrationNumber,
        website: kyc.website,
        mediaPlatformType: kyc.mediaPlatformType,
        numberOfStaff: kyc.numberOfStaff ? parseInt(kyc.numberOfStaff, 10) : undefined,
        secondaryContactName: kyc.secondaryContactName,
        secondaryContactPhone: normalizePhone(kyc.secondaryContactPhone),
        secondaryContactEmail: kyc.secondaryContactEmail,
      };
    }
    return {
      ...base,
      gender: kyc.gender,
      nrcNumber: kyc.nrcNumber.trim(),
      dateOfBirth: iso(kyc.dateOfBirth),
      employmentStatus: isStudent ? 'student' : kyc.employmentStatus,
      currentEmployer: kyc.currentEmployer.trim(),
      employerAddress: kyc.employerAddress,
      jobTitle: kyc.jobTitle.trim(),
      dutyStation: isStudent ? '' : kyc.dutyStation,
      areasOfSpecialization: kyc.areasOfSpecialization,
      professionalQualifications: kyc.professionalQualifications,
      supervisorName: kyc.supervisorName.trim(),
      supervisorPosition: kyc.supervisorPosition.trim(),
      supervisorPhone: normalizePhone(kyc.supervisorPhone),
      supervisorEmail: kyc.supervisorEmail.trim(),
      emergencyContactName: kyc.emergencyContactName,
      emergencyContactPhone: normalizePhone(kyc.emergencyContactPhone),
      ...(isStudent ? { expectedGraduation: iso(kyc.expectedGraduation) } : {}),
    };
  }, [user, kyc, isOrg, isStudent, consentData, consentComm]);

  const handleSubmit = async () => {
    if (!user) return;
    const slots = DOC_SLOTS[category];
    const missing = slots.filter((s) => !files[s.key] && !onFile[s.key]);
    if (missing.length > 0) {
      toast.error(`Please upload: ${missing.map((s) => s.label).join(', ')}`);
      return;
    }
    if (!consentData) { toast.error('You must consent to data processing to submit your application.'); return; }
    const problem = validateStep2();
    if (problem) { toast.error(problem); setStep(2); return; }

    const auth = { Authorization: `Bearer ${localStorage.getItem('authToken')}` };
    setSubmitting(true);
    try {
      // 1. the application record (created once; a retry reuses it)
      if (!appIdRef.current) {
        const res = await fetch('/api/applications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...auth },
          body: JSON.stringify(buildPayload()),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          const violations: { message: string }[] = err?.violations || [];
          throw new Error(violations.length ? violations.map((v) => v.message).join(' ') : err?.error || 'Could not submit your application.');
        }
        const app = await res.json();
        appIdRef.current = app.id;
      }

      // 2. documents (only the ones not stored yet; every failure is reported)
      for (const slot of slots) {
        const file = files[slot.key];
        if (!file || uploadedRef.current[slot.key]) continue;
        const fd = new FormData();
        fd.append('file', file);
        fd.append('userId', user.id);
        fd.append('applicationId', appIdRef.current as string);
        fd.append('type', slot.type);
        fd.append('name', `${slot.label} — ${file.name}`);
        const up = await fetch('/api/documents/upload', { method: 'POST', headers: auth, body: fd });
        if (!up.ok) {
          const err = await up.json().catch(() => ({}));
          throw new Error(`"${slot.label}" could not be uploaded: ${err?.error || 'please try again'}. Your other details are saved. Press Submit again to retry.`);
        }
        uploadedRef.current[slot.key] = true;
      }

      // 3. mark the account as submitted
      const put = await fetch(`/api/members/${user.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...auth },
        body: JSON.stringify({ registrationStatus: 'submitted' }),
      });
      if (!put.ok) throw new Error('Your application was received but its status could not be updated. Please press Submit again.');

      if (draftKey) { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } }
      toast.success('Application submitted. MISA Zambia will review it and you will see the decision on your dashboard.');
      await refreshUser();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── pieces of UI ───────────────────────────────────────────────────────────────
  const provinceDistrict = (districtLabel: string) => (
    <>
      <Field label="Province" required>
        <Select value={kyc.province} onValueChange={(v) => setKyc((p) => ({ ...p, province: v, district: '' }))}>
          <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
          <SelectContent>
            {ZAMBIA_PROVINCES.map((pv) => <SelectItem key={pv} value={pv}>{pv}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
      <Field label={districtLabel} required>
        <Select value={kyc.district} onValueChange={setPick('district')} disabled={!kyc.province}>
          <SelectTrigger>
            <SelectValue placeholder={kyc.province ? 'Select district' : 'Select a province first'} />
          </SelectTrigger>
          <SelectContent>
            {districtsFor(kyc.province).map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
          </SelectContent>
        </Select>
      </Field>
    </>
  );

  const categoryChoices: { value: Category; title: string; blurb: string; icon: React.ReactNode }[] = [
    { value: 'individual', title: 'Individual', blurb: 'Journalists and media practitioners', icon: <UserIcon className="h-5 w-5" /> },
    { value: 'student', title: 'Student', blurb: 'Journalism / media studies students', icon: <GraduationCap className="h-5 w-5" /> },
    { value: 'institutional', title: 'Organisation', blurb: 'Media houses and institutions', icon: <Building2 className="h-5 w-5" /> },
  ];

  const stepper = (
    <ol className="flex items-center justify-center gap-2 sm:gap-4 mb-6" aria-label="Progress">
      {STEPS.map((s, i) => {
        const done = step > s.n;
        const current = step === s.n;
        return (
          <li key={s.n} className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-2">
              <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${done ? 'bg-green-600 text-white' : current ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                {done ? <Check className="h-4 w-4" /> : s.n}
              </span>
              <span className={`hidden sm:inline text-sm ${current ? 'font-semibold text-gray-900' : 'text-gray-500'}`}>{s.label}</span>
            </div>
            {i < STEPS.length - 1 && <span className="h-px w-6 sm:w-12 bg-slate-300" />}
          </li>
        );
      })}
    </ol>
  );

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  // signed in but not allowed here: the effect above is already redirecting
  if (user && !isEditableMember) return null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 py-8 px-4">
      <div className={`mx-auto w-full ${step === 2 ? 'max-w-6xl' : 'max-w-3xl'}`}>
        <div className="text-center mb-6">
          <Link to="/"><img src="/misa-logo.png" alt="MISA Zambia" className="mx-auto h-16 w-auto object-contain" /></Link>
          <h1 className="mt-3 text-2xl sm:text-3xl font-bold text-gray-900">Become a MISA Zambia member</h1>
          <p className="mt-1 text-gray-600">It takes about ten minutes. Your progress is saved as you go.</p>
        </div>

        {stepper}

        {user && status === 'requires_info' && (
          <Alert className="mb-4 border-amber-300 bg-amber-50">
            <AlertDescription className="text-amber-900">
              <p className="font-semibold">MISA has asked for more information</p>
              {infoNotes && <p className="mt-1 italic border-l-2 border-amber-400 pl-3">&ldquo;{infoNotes}&rdquo;</p>}
              <p className="mt-1 text-sm">Please update your details and documents below, then submit again.</p>
            </AlertDescription>
          </Alert>
        )}

        {/* ───────── Step 1 ───────── */}
        {step === 1 && (
          <Card className="shadow-xl">
            <CardHeader>
              <CardTitle>Create your account</CardTitle>
              <CardDescription>Choose the membership type that fits you, then set up your sign-in.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {step1Error && (
                <Alert variant="destructive"><AlertDescription>{step1Error}</AlertDescription></Alert>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                {categoryChoices.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setAcct((a) => ({ ...a, category: c.value }))}
                    className={`rounded-lg border p-3 text-left transition-all ${acct.category === c.value ? 'border-blue-600 bg-blue-50 ring-1 ring-blue-600' : 'border-slate-200 bg-white hover:border-blue-300'}`}
                  >
                    <span className={`flex items-center gap-2 font-semibold ${acct.category === c.value ? 'text-blue-700' : 'text-gray-900'}`}>
                      {c.icon}{c.title}
                    </span>
                    <span className="mt-1 block text-xs text-gray-600">{c.blurb}</span>
                  </button>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={acct.category === 'institutional' ? 'Contact person: first name' : 'First name'} required>
                  <Input value={acct.firstName} onChange={(e) => setAcct((a) => ({ ...a, firstName: e.target.value }))} autoComplete="given-name" />
                </Field>
                <Field label={acct.category === 'institutional' ? 'Contact person: last name' : 'Last name'} required>
                  <Input value={acct.lastName} onChange={(e) => setAcct((a) => ({ ...a, lastName: e.target.value }))} autoComplete="family-name" />
                </Field>
                <Field label="Email address" required className="sm:col-span-2">
                  <Input type="email" value={acct.email} onChange={(e) => setAcct((a) => ({ ...a, email: e.target.value }))} autoComplete="email" />
                </Field>
                <Field label="Password" required>
                  <div className="relative">
                    <Input
                      type={showPw ? 'text' : 'password'}
                      value={acct.password}
                      onChange={(e) => setAcct((a) => ({ ...a, password: e.target.value }))}
                      placeholder="At least 8 characters"
                      className="pr-10"
                      autoComplete="new-password"
                    />
                    <button type="button" onClick={() => setShowPw((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" aria-label={showPw ? 'Hide password' : 'Show password'}>
                      {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </Field>
                <Field label="Confirm password" required>
                  <Input
                    type={showPw ? 'text' : 'password'}
                    value={acct.confirmPassword}
                    onChange={(e) => setAcct((a) => ({ ...a, confirmPassword: e.target.value }))}
                    autoComplete="new-password"
                  />
                </Field>
              </div>

              <Button onClick={handleCreateAccount} disabled={creating} className="w-full h-11 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white">
                {creating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating account...</> : 'Continue'}
              </Button>
              <p className="text-center text-xs text-gray-500">By continuing you agree to the <a href="/terms/" target="_blank" rel="noopener" className="underline">Terms of Use</a> and confirm you have read the <a href="/privacy/" target="_blank" rel="noopener" className="underline">Privacy Policy</a>.</p>
              <p className="text-center text-sm text-gray-600">
                Already have an account? <Link to="/login" className="font-medium text-blue-600 hover:text-blue-700">Sign in</Link>
              </p>
            </CardContent>
          </Card>
        )}

        {/* ───────── Step 2 ───────── */}
        {step === 2 && user && (
          <div className="space-y-5">
            {!hydrated ? (
              <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
            ) : (
              <>
                <Alert className="border-blue-200 bg-blue-50">
                  <AlertDescription className="text-blue-800 text-sm">
                    Fields marked <span className="font-bold text-red-500">*</span> are required. Details are saved on this device as you type.
                  </AlertDescription>
                </Alert>

                {!isOrg ? (
                  <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
                    <Card>
                      <CardHeader><CardTitle>Personal details</CardTitle></CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <Field label="Phone number" required>
                          <Input type="tel" inputMode="tel" autoComplete="tel" placeholder="097 123 4567 or +260 97 123 4567" value={kyc.phone} onChange={(e) => setKyc((p) => ({ ...p, phone: formatPhoneInput(e.target.value) }))} />
                        </Field>
                        <Field label="Gender" required>
                          <Select value={kyc.gender} onValueChange={setPick('gender')}>
                            <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="male">Male</SelectItem>
                              <SelectItem value="female">Female</SelectItem>
                              <SelectItem value="other">Other / Prefer not to say</SelectItem>
                            </SelectContent>
                          </Select>
                        </Field>
                        <Field label="NRC number" required>
                          <Input inputMode="numeric" placeholder="e.g. 123456/78/1" value={kyc.nrcNumber} onChange={(e) => { const deleting = e.target.value.length < kyc.nrcNumber.length; setKyc((p) => ({ ...p, nrcNumber: formatNrcInput(e.target.value, deleting) })); }} />
                        </Field>
                        <Field label="Date of birth" required>
                          <Input type="date" value={kyc.dateOfBirth} onChange={setText('dateOfBirth')} />
                        </Field>
                        {provinceDistrict('District (where you are based)')}
                        {!isStudent && (
                          <Field label="Employment status" required>
                            <Select value={kyc.employmentStatus} onValueChange={setPick('employmentStatus')}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="employed">Employed</SelectItem>
                                <SelectItem value="freelance">Freelance</SelectItem>
                              </SelectContent>
                            </Select>
                          </Field>
                        )}
                        <Field label="Professional qualifications">
                          <Input placeholder="e.g. Bachelor of Journalism" value={kyc.professionalQualifications} onChange={setText('professionalQualifications')} />
                        </Field>
                        <Field label="Areas of specialization">
                          <Input placeholder="e.g. Broadcast, Print, Online" value={kyc.areasOfSpecialization} onChange={setText('areasOfSpecialization')} />
                        </Field>
                      </CardContent>
                    </Card>

                    <div className="space-y-5">
                    <Card>
                      <CardHeader><CardTitle>{isStudent ? 'Your institution' : 'Employment details'}</CardTitle></CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <Field label={isStudent ? 'School / institution name' : 'Current employer'} required>
                          <Input placeholder={isStudent ? 'e.g. University of Zambia' : 'Media house / organisation name'} value={kyc.currentEmployer} onChange={setText('currentEmployer')} />
                        </Field>
                        <Field label={isStudent ? 'Course / programme of study' : 'Job title'} required>
                          <Input placeholder={isStudent ? 'e.g. BA Mass Communication' : 'e.g. Senior Reporter'} value={kyc.jobTitle} onChange={setText('jobTitle')} />
                        </Field>
                        {isStudent && (
                          <Field label="Expected graduation date" required>
                            <Input type="date" value={kyc.expectedGraduation} onChange={setText('expectedGraduation')} />
                          </Field>
                        )}
                        <Field label={isStudent ? 'Institution address' : 'Employer address'}>
                          <Input value={kyc.employerAddress} onChange={setText('employerAddress')} />
                        </Field>
                        {!isStudent && (
                          <Field label="Duty station">
                            <Input placeholder="City / town where you work" value={kyc.dutyStation} onChange={setText('dutyStation')} />
                          </Field>
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>{isStudent ? 'Academic supervisor' : 'Supervisor'}</CardTitle>
                        <CardDescription>
                          {isStudent ? 'A lecturer or head of department who can vouch for you.' : 'Someone at your workplace who can confirm your details.'}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <Field label="Full name" required><Input value={kyc.supervisorName} onChange={setText('supervisorName')} /></Field>
                        <Field label="Position" required><Input value={kyc.supervisorPosition} onChange={setText('supervisorPosition')} /></Field>
                        <Field label="Phone" required><Input type="tel" inputMode="tel" placeholder="097 123 4567" value={kyc.supervisorPhone} onChange={(e) => setKyc((p) => ({ ...p, supervisorPhone: formatPhoneInput(e.target.value) }))} /></Field>
                        <Field label="Email" required><Input type="email" value={kyc.supervisorEmail} onChange={setText('supervisorEmail')} /></Field>
                        <Field label="Emergency contact name"><Input value={kyc.emergencyContactName} onChange={setText('emergencyContactName')} /></Field>
                        <Field label="Emergency contact phone"><Input type="tel" inputMode="tel" placeholder="097 123 4567" value={kyc.emergencyContactPhone} onChange={(e) => setKyc((p) => ({ ...p, emergencyContactPhone: formatPhoneInput(e.target.value) }))} /></Field>
                      </CardContent>
                    </Card>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
                    <Card>
                      <CardHeader><CardTitle>Organisation details</CardTitle></CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <Field label="Organisation name" required><Input value={kyc.organization} onChange={setText('organization')} /></Field>
                        <Field label="Date established"><Input type="date" value={kyc.dateOfEstablishment} onChange={setText('dateOfEstablishment')} /></Field>
                        <Field label="Organisation type" required>
                          <Select value={kyc.organizationType} onValueChange={setPick('organizationType')}>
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
                        </Field>
                        <Field label="Ownership" required>
                          <Select value={kyc.ownership} onValueChange={setPick('ownership')}>
                            <SelectTrigger><SelectValue placeholder="Select ownership" /></SelectTrigger>
                            <SelectContent>
                              <SelectItem value="private">Private</SelectItem>
                              <SelectItem value="community">Community</SelectItem>
                              <SelectItem value="church">Church / Religious</SelectItem>
                              <SelectItem value="ngo">NGO</SelectItem>
                              <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                          </Select>
                        </Field>
                        <Field label="Location (city / town)" required><Input value={kyc.location} onChange={setText('location')} /></Field>
                        {provinceDistrict('District')}
                        <Field label="Area of coverage"><Input placeholder="e.g. Copperbelt, National" value={kyc.areaOfCoverage} onChange={setText('areaOfCoverage')} /></Field>
                        <Field label="Languages used"><Input placeholder="e.g. English, Bemba, Nyanja" value={kyc.languagesUsed} onChange={setText('languagesUsed')} /></Field>
                        <Field label="Media platform type"><Input placeholder="e.g. FM Radio, Online News" value={kyc.mediaPlatformType} onChange={setText('mediaPlatformType')} /></Field>
                        <Field label="Number of staff"><Input type="number" min="1" value={kyc.numberOfStaff} onChange={setText('numberOfStaff')} /></Field>
                        <Field label="Registration number"><Input value={kyc.registrationNumber} onChange={setText('registrationNumber')} /></Field>
                        <Field label="Website"><Input type="url" placeholder="https://" value={kyc.website} onChange={setText('website')} /></Field>
                        <Field label="Postal address" required className="md:col-span-2">
                          <Textarea rows={2} value={kyc.postalAddress} onChange={setText('postalAddress')} />
                        </Field>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader><CardTitle>Contact information</CardTitle></CardHeader>
                      <CardContent className="grid gap-4 md:grid-cols-2">
                        <Field label="Contact person" required><Input value={kyc.contactPerson} onChange={setText('contactPerson')} /></Field>
                        <Field label="Contact person position" required><Input value={kyc.contactPersonPosition} onChange={setText('contactPersonPosition')} /></Field>
                        <Field label="Phone" required><Input type="tel" inputMode="tel" autoComplete="tel" placeholder="097 123 4567 or +260 97 123 4567" value={kyc.phone} onChange={(e) => setKyc((p) => ({ ...p, phone: formatPhoneInput(e.target.value) }))} /></Field>
                        <Field label="Landline"><Input type="tel" value={kyc.landline} onChange={setText('landline')} /></Field>
                        <Field label="Secondary contact name"><Input value={kyc.secondaryContactName} onChange={setText('secondaryContactName')} /></Field>
                        <Field label="Secondary contact phone"><Input type="tel" inputMode="tel" placeholder="097 123 4567" value={kyc.secondaryContactPhone} onChange={(e) => setKyc((p) => ({ ...p, secondaryContactPhone: formatPhoneInput(e.target.value) }))} /></Field>
                        <Field label="Secondary contact email" className="md:col-span-2"><Input type="email" value={kyc.secondaryContactEmail} onChange={setText('secondaryContactEmail')} /></Field>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <div className="flex justify-end">
                  <Button onClick={handleToStep3} className="h-11 px-8 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white">
                    Continue to documents
                  </Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ───────── Step 3 ───────── */}
        {step === 3 && user && (
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>Required documents</CardTitle>
                <CardDescription>Accepted formats: PDF, JPG, PNG. Maximum 10 MB each.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {DOC_SLOTS[category].map((slot) => {
                  const file = files[slot.key];
                  const stored = !!onFile[slot.key] && !file;
                  return (
                    <div key={slot.key} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-3">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <FileText className="h-5 w-5 shrink-0 text-gray-400" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-gray-900">{slot.label}<Req /></p>
                          {file && <p className="truncate text-xs font-medium text-green-600">{file.name}</p>}
                          {stored && <p className="text-xs text-gray-500">Already on file. Upload a new one only to replace it.</p>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {(file || stored) && (
                          <Badge className="bg-green-100 text-green-800 hover:bg-green-100 text-xs">
                            <CheckCircle className="mr-1 h-3 w-3" />{file ? 'Attached' : 'On file'}
                          </Badge>
                        )}
                        {(file || (stored && onFileIds[slot.key])) && (
                          <Button type="button" size="sm" variant="outline" onClick={() => setPreview({ title: slot.label, file, docId: file ? undefined : onFileIds[slot.key], fileName: file?.name })}>
                            <Eye className="mr-1 h-3 w-3" />Preview
                          </Button>
                        )}
                        {file && (
                          <Button type="button" size="sm" variant="ghost" className="p-1 text-red-500 hover:text-red-700" onClick={() => handleRemoveFile(slot)} aria-label={`Remove ${slot.label}`}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                        {!file && (
                          <label className="cursor-pointer">
                            <input type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handlePickFile(e, slot)} />
                            <Button type="button" size="sm" variant="outline" asChild>
                              <span><Upload className="mr-1 h-3 w-3" />{stored ? 'Replace' : 'Upload'}</span>
                            </Button>
                          </label>
                        )}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Consent and declaration</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <input type="checkbox" id="wz-consent-data" className="mt-1" checked={consentData} onChange={(e) => setConsentData(e.target.checked)} />
                  <label htmlFor="wz-consent-data" className="cursor-pointer text-sm text-gray-700">
                    <span className="font-semibold">I consent to MISA Zambia processing my personal data</span> for membership administration, as described in the <a href="/privacy/" target="_blank" rel="noopener" className="text-blue-600 underline">Privacy Policy</a>. I understand that our hosting and email providers may process it on servers outside Zambia.<Req />
                  </label>
                </div>
                <div className="flex items-start gap-3">
                  <input type="checkbox" id="wz-consent-comm" className="mt-1" checked={consentComm} onChange={(e) => setConsentComm(e.target.checked)} />
                  <label htmlFor="wz-consent-comm" className="cursor-pointer text-sm text-gray-700">
                    I agree to receive membership-related communications from MISA Zambia by email and/or SMS.
                  </label>
                </div>
                <Separator />
                <p className="text-xs leading-relaxed text-gray-500">
                  I declare that all information provided in this application is true and accurate to the best of my knowledge. I understand that providing false information may result in the rejection or cancellation of my membership.
                </p>
              </CardContent>
            </Card>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button type="button" variant="outline" onClick={() => { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }); }} disabled={submitting} className="h-11">
                Back
              </Button>
              <Button onClick={handleSubmit} disabled={submitting} className="h-11 px-8 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-semibold">
                {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</> : 'Submit application'}
              </Button>
            </div>
          </div>
        )}
      </div>

      <DocumentPreviewDialog
        open={!!preview}
        onOpenChange={(o) => { if (!o) setPreview(null); }}
        title={preview?.title || 'Document'}
        file={preview?.file}
        docId={preview?.docId}
        fileName={preview?.fileName}
      />
    </div>
  );
};

export default RegistrationWizard;
