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
import { FileDropTarget } from '@/components/ui/file-drop';
import { Separator } from '@/components/ui/separator';
import {
  Check, CheckCircle, FileText, GraduationCap, Building2, User as UserIcon,
  Eye, EyeOff, Info, Loader2, Trash2, Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatPhoneInput, formatNrcInput, isValidPhone, isValidNrc, normalizePhone } from '@/utils/inputFormat';
import { DocumentPreviewDialog } from '@/components/DocumentPreviewDialog';
import { cn } from '@/lib/utils';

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
  <div className={`space-y-1.5 ${className}`}>
    <Label>{label}{required && <Req />}</Label>
    {children}
  </div>
);

/** One card of step 2: compact header, two columns of fields from the sm breakpoint up. */
const Section = ({ title, description, className, children }: { title: string; description?: string; className?: string; children: React.ReactNode }) => (
  <Card className={cn('border-misa-line bg-white shadow-sm', className)}>
    <CardHeader className="space-y-0.5 px-5 pb-3 pt-4">
      <CardTitle className="text-base font-semibold text-misa-ink">{title}</CardTitle>
      {description && <CardDescription className="text-sm text-misa-muted">{description}</CardDescription>}
    </CardHeader>
    <CardContent className="grid gap-x-4 gap-y-3 px-5 pb-5 pt-0 sm:grid-cols-2">{children}</CardContent>
  </Card>
);

const PasswordInput = ({ value, onChange, visible, onToggle, placeholder }: {
  value: string; onChange: (v: string) => void; visible: boolean; onToggle: () => void; placeholder?: string;
}) => (
  <div className="relative">
    <Input
      type={visible ? 'text' : 'password'}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="pr-10"
      autoComplete="new-password"
    />
    <button
      type="button"
      onClick={onToggle}
      className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-misa-muted hover:text-misa-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue"
      aria-label={visible ? 'Hide password' : 'Show password'}
    >
      {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </button>
  </div>
);

const STEPS = [
  { n: 1, label: 'Account' },
  { n: 2, label: 'Your details' },
  { n: 3, label: 'Documents & submit' },
];


/** Progress: completed = green tick, current = navy, upcoming = grey. Horizontal on phones and in the step 2 header, vertical in the desktop side panel. */
const Stepper = ({ step, orientation, className = '' }: { step: number; orientation: 'horizontal' | 'vertical'; className?: string }) => {
  const circle = (n: number) => {
    const done = step > n;
    const current = step === n;
    return (
      <span
        className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold', done ? 'bg-misa-success text-white' : current ? 'bg-misa-navy text-white' : 'border border-misa-line bg-white text-misa-muted')}
        aria-hidden="true"
      >
        {done ? <Check className="h-4 w-4" /> : n}
      </span>
    );
  };
  const state = (n: number) => (step > n ? 'completed' : step === n ? 'current step' : 'upcoming');

  if (orientation === 'vertical') {
    return (
      <ol className={cn('flex-col items-start text-left', className)} aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.n} aria-current={step === s.n ? 'step' : undefined} className="flex flex-col">
            <div className="flex items-center gap-3">
              {circle(s.n)}
              <span className={cn('text-sm sm:text-base', step === s.n ? 'font-semibold text-misa-ink' : step > s.n ? 'font-medium text-misa-success' : 'text-misa-muted')}>
                {s.label}<span className="sr-only"> ({state(s.n)})</span>
              </span>
            </div>
            {i < STEPS.length - 1 && <span aria-hidden="true" className={cn('my-1 ml-[15px] h-5 w-0.5', step > s.n ? 'bg-misa-success' : 'bg-misa-line')} />}
          </li>
        ))}
      </ol>
    );
  }

  return (
    <div className={className}>
      <ol className="flex items-center justify-center gap-2 sm:gap-3" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s.n} aria-current={step === s.n ? 'step' : undefined} className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2">
              {circle(s.n)}
              <span className={cn('hidden whitespace-nowrap text-sm sm:inline', step === s.n ? 'font-semibold text-misa-ink' : step > s.n ? 'font-medium text-misa-success' : 'text-misa-muted')}>
                {s.label}<span className="sr-only"> ({state(s.n)})</span>
              </span>
            </div>
            {i < STEPS.length - 1 && <span aria-hidden="true" className={cn('h-0.5 w-6 sm:w-10', step > s.n ? 'bg-misa-success' : 'bg-misa-line')} />}
          </li>
        ))}
      </ol>
      <p className="mt-1.5 text-center text-xs text-misa-muted sm:hidden">Step {step} of {STEPS.length}: {STEPS[step - 1].label}</p>
    </div>
  );
};

const RegistrationWizard = () => {
  usePageMeta({
    title: 'Apply for MISA Zambia membership | Register online',
    description: 'Create your account, enter your details and upload your documents to apply for MISA Zambia membership. Individuals, students and organisations can apply online.',
    path: '/register',
  });
  const { user, register, refreshUser, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();

  // Same navy-and-neutral colour tokens as the dashboard (on <html>, so select menus and dialogs match too).
  useEffect(() => {
    document.documentElement.classList.add('dashboard-theme');
    return () => document.documentElement.classList.remove('dashboard-theme');
  }, []);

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
  // One path for a chosen file and a dropped file: same type and size checks either way.
  const acceptFile = (file: File, slot: DocSlot) => {
    if (!ALLOWED_MIME.includes(file.type)) { toast.error('Only PDF, PNG and JPEG files are allowed.'); return; }
    if (file.size > MAX_FILE_BYTES) { toast.error('That file is larger than 10 MB. Please choose a smaller one.'); return; }
    uploadedRef.current[slot.key] = false; // a replaced file must be uploaded again
    setFiles((p) => ({ ...p, [slot.key]: file }));
  };
  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>, slot: DocSlot) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) acceptFile(file, slot);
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
  const chosenCategory = categoryChoices.find((c) => c.value === acct.category) || categoryChoices[0];

  const requiresInfoAlert = user && status === 'requires_info' ? (
    <Alert className="border-misa-pending/40 bg-misa-pending-tint px-4 py-3">
      <AlertDescription className="text-misa-pending-text">
        <p className="font-semibold">MISA has asked for more information</p>
        {infoNotes && <p className="mt-1 border-l-2 border-misa-pending pl-3 italic">&ldquo;{infoNotes}&rdquo;</p>}
        <p className="mt-1 text-sm">Please update your details and documents below, then submit again.</p>
      </AlertDescription>
    </Alert>
  ) : null;

  const logo = (cls: string) => (
    <Link to="/" className="inline-block rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue focus-visible:ring-offset-2">
      <img src="/misa-logo-trim.png" alt="MISA Zambia" width={297} height={112} className={cls} />
    </Link>
  );

  if (authLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-misa-page">
        <Loader2 className="h-8 w-8 animate-spin text-misa-navy" />
      </div>
    );
  }

  // signed in but not allowed here: the effect above is already redirecting
  if (user && !isEditableMember) return null;

  // Steps 1 and 3 share one two-column frame (branding and progress on one side, the form on the other).
  // On a phone the branding stacks above the form. Step 2 is wider, so it gets a slim header instead.
  const splitFrame = (branding: React.ReactNode, form: React.ReactNode, brandingOnLeft: boolean) => (
    <div className={`mx-auto w-full max-w-6xl px-4 sm:px-6 lg:grid lg:min-h-dvh lg:items-center lg:gap-x-12 lg:px-8 ${brandingOnLeft ? 'lg:grid-cols-[9fr_11fr]' : 'lg:grid-cols-[11fr_9fr]'}`}>
      <aside className={`flex flex-col items-center pb-3 pt-5 text-center lg:sticky lg:top-0 lg:h-dvh lg:justify-center lg:self-start lg:py-8 ${brandingOnLeft ? 'lg:order-1' : 'lg:order-2'}`}>
        {branding}
      </aside>
      <main className={`pb-8 lg:flex lg:flex-col lg:justify-center lg:py-8 ${brandingOnLeft ? 'lg:order-2' : 'lg:order-1'}`}>
        {form}
      </main>
    </div>
  );

  const branding = (
    <>
      {logo('h-12 w-auto sm:h-14 lg:h-auto lg:w-64 xl:w-72')}
      <h1 className="mt-3 text-xl font-bold leading-tight text-misa-ink sm:text-2xl lg:mt-6 lg:text-3xl">Become a MISA Zambia member</h1>
      <p className="mt-1 max-w-sm text-sm text-misa-muted lg:mt-2 lg:text-base">It takes about ten minutes. Your progress is saved as you go.</p>
      <div className="mt-4 lg:mt-8">
        <Stepper step={step} orientation="horizontal" className="lg:hidden" />
        <Stepper step={step} orientation="vertical" className="hidden lg:flex" />
      </div>
    </>
  );

  const navyButton = 'bg-misa-navy text-white hover:bg-misa-navy/90';

  return (
    <div className="min-h-dvh bg-misa-page text-misa-ink">
      {/* ───────── Step 1 ───────── */}
      {step === 1 && splitFrame(branding, (
        <Card className="mx-auto w-full max-w-xl border-misa-line bg-white shadow-sm">
          <CardHeader className="space-y-1 px-5 pb-3 pt-5 sm:px-6">
            <CardTitle className="text-xl text-misa-ink">Create your account</CardTitle>
            <CardDescription className="text-misa-muted">Choose the membership type that fits you, then set up your sign-in.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-5 pb-5 sm:px-6 sm:pb-6">
            {step1Error && (
              <Alert variant="destructive" className="py-3"><AlertDescription>{step1Error}</AlertDescription></Alert>
            )}

            <div>
              <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Membership type">
                {categoryChoices.map((c) => {
                  const selected = acct.category === c.value;
                  return (
                    <button
                      key={c.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setAcct((a) => ({ ...a, category: c.value }))}
                      className={`rounded-lg border px-2 py-2.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue focus-visible:ring-offset-2 sm:px-3 sm:text-left ${selected ? 'border-misa-navy bg-misa-info-tint/50 ring-1 ring-misa-navy' : 'border-misa-line bg-white hover:border-misa-blue/50'}`}
                    >
                      <span className={`flex flex-col items-center gap-1 text-sm font-semibold sm:flex-row sm:gap-2 ${selected ? 'text-misa-navy' : 'text-misa-ink'}`}>
                        {c.icon}{c.title}
                      </span>
                      <span className="mt-1 hidden text-xs leading-snug text-misa-muted sm:block">{c.blurb}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-misa-muted sm:hidden">{chosenCategory.blurb}</p>
            </div>

            <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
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
                <PasswordInput
                  value={acct.password}
                  onChange={(v) => setAcct((a) => ({ ...a, password: v }))}
                  visible={showPw}
                  onToggle={() => setShowPw((v) => !v)}
                  placeholder="At least 8 characters"
                />
              </Field>
              <Field label="Confirm password" required>
                <PasswordInput
                  value={acct.confirmPassword}
                  onChange={(v) => setAcct((a) => ({ ...a, confirmPassword: v }))}
                  visible={showPw}
                  onToggle={() => setShowPw((v) => !v)}
                />
              </Field>
            </div>

            <div className="space-y-2.5">
              <Button onClick={handleCreateAccount} disabled={creating} className={`h-11 w-full ${navyButton}`}>
                {creating ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating account...</> : 'Continue'}
              </Button>
              <p className="text-center text-xs text-misa-muted">By continuing you agree to the <a href="/terms/" target="_blank" rel="noopener" className="underline">Terms of Use</a> and confirm you have read the <a href="/privacy/" target="_blank" rel="noopener" className="underline">Privacy Policy</a>.</p>
              <p className="text-center text-sm text-misa-muted">
                Already have an account? <Link to="/login" className="font-medium text-misa-blue hover:underline">Sign in</Link>
              </p>
            </div>
          </CardContent>
        </Card>
      ), true)}

      {/* ───────── Step 2 ───────── */}
      {step === 2 && user && (
        <div className="mx-auto w-full max-w-6xl px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-6">
          <header className="mb-4 flex flex-col items-center gap-3 text-center lg:flex-row lg:justify-between lg:gap-8 lg:text-left">
            <div className="flex flex-col items-center gap-2 lg:flex-row lg:gap-5">
              {logo('h-12 w-auto lg:h-14')}
              <div>
                <h1 className="text-xl font-bold leading-tight text-misa-ink sm:text-2xl">Become a MISA Zambia member</h1>
                <p className="mt-0.5 text-sm text-misa-muted">It takes about ten minutes. Your progress is saved as you go.</p>
              </div>
            </div>
            <Stepper step={step} orientation="horizontal" />
          </header>

          {!hydrated ? (
            <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-misa-navy" /></div>
          ) : (
            <div className="space-y-4">
              {requiresInfoAlert}
              <p className="flex items-center gap-2 rounded-md border border-misa-line bg-white px-3 py-2 text-xs text-misa-muted sm:text-sm">
                <Info className="h-4 w-4 shrink-0 text-misa-blue" aria-hidden="true" />
                <span>Fields marked <span className="font-bold text-red-500">*</span> are required. Details are saved on this device as you type.</span>
              </p>

              {!isOrg ? (
                // Phone: Personal, Institution/Employment, Supervisor, Emergency (the order props). Desktop: two columns,
                // Personal + Emergency on the left, Institution/Employment + Supervisor on the right, each column as tall as its own cards.
                <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
                  <div className="contents lg:flex lg:flex-col lg:gap-4">
                    <Section title="Personal Details" className="order-1">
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
                    </Section>

                    <Section title="Emergency Contact" description="Someone we can contact in case of an emergency." className="order-4">
                      <Field label="Emergency contact name"><Input autoComplete="off" value={kyc.emergencyContactName} onChange={setText('emergencyContactName')} /></Field>
                      <Field label="Emergency contact phone number"><Input type="tel" inputMode="tel" placeholder="097 123 4567" value={kyc.emergencyContactPhone} onChange={(e) => setKyc((p) => ({ ...p, emergencyContactPhone: formatPhoneInput(e.target.value) }))} /></Field>
                    </Section>
                  </div>

                  <div className="contents lg:flex lg:flex-col lg:gap-4">
                    <Section title={isStudent ? 'Your Institution' : 'Employment Details'} className="order-2">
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
                    </Section>

                    <Section
                      title={isStudent ? 'Academic Supervisor' : 'Supervisor'}
                      description={isStudent ? 'A lecturer or head of department who can vouch for you.' : 'Someone at your workplace who can confirm your details.'}
                      className="order-3"
                    >
                      <Field label="Full name" required><Input value={kyc.supervisorName} onChange={setText('supervisorName')} /></Field>
                      <Field label="Position" required><Input value={kyc.supervisorPosition} onChange={setText('supervisorPosition')} /></Field>
                      <Field label="Phone" required><Input type="tel" inputMode="tel" placeholder="097 123 4567" value={kyc.supervisorPhone} onChange={(e) => setKyc((p) => ({ ...p, supervisorPhone: formatPhoneInput(e.target.value) }))} /></Field>
                      <Field label="Email" required><Input type="email" value={kyc.supervisorEmail} onChange={setText('supervisorEmail')} /></Field>
                    </Section>

                    <div className="order-5 flex justify-end">
                      <Button onClick={handleToStep3} className={`h-11 w-full px-8 sm:w-auto ${navyButton}`}>
                        Continue to Documents
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5">
                  <div className="flex flex-col gap-4">
                  <Section title="Organisation Details">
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
                    <Field label="Postal address" required className="sm:col-span-2">
                      <Textarea rows={2} value={kyc.postalAddress} onChange={setText('postalAddress')} />
                    </Field>
                  </Section>

                  </div>

                  <div className="flex flex-col gap-4">
                  <Section title="Contact Information">
                    <Field label="Contact person" required><Input value={kyc.contactPerson} onChange={setText('contactPerson')} /></Field>
                    <Field label="Contact person position" required><Input value={kyc.contactPersonPosition} onChange={setText('contactPersonPosition')} /></Field>
                    <Field label="Phone" required><Input type="tel" inputMode="tel" autoComplete="tel" placeholder="097 123 4567 or +260 97 123 4567" value={kyc.phone} onChange={(e) => setKyc((p) => ({ ...p, phone: formatPhoneInput(e.target.value) }))} /></Field>
                    <Field label="Landline"><Input type="tel" value={kyc.landline} onChange={setText('landline')} /></Field>
                    <Field label="Secondary contact name"><Input value={kyc.secondaryContactName} onChange={setText('secondaryContactName')} /></Field>
                    <Field label="Secondary contact phone"><Input type="tel" inputMode="tel" placeholder="097 123 4567" value={kyc.secondaryContactPhone} onChange={(e) => setKyc((p) => ({ ...p, secondaryContactPhone: formatPhoneInput(e.target.value) }))} /></Field>
                    <Field label="Secondary contact email" className="sm:col-span-2"><Input type="email" value={kyc.secondaryContactEmail} onChange={setText('secondaryContactEmail')} /></Field>
                  </Section>

                    <div className="flex justify-end">
                      <Button onClick={handleToStep3} className={`h-11 w-full px-8 sm:w-auto ${navyButton}`}>
                        Continue to Documents
                      </Button>
                    </div>
                  </div>
                </div>
              )}

            </div>
          )}
        </div>
      )}

      {/* ───────── Step 3 ───────── */}
      {step === 3 && user && splitFrame(branding, (
        <div className="space-y-4">
          {requiresInfoAlert}
          <Card className="border-misa-line bg-white shadow-sm">
            <CardHeader className="space-y-0.5 px-5 pb-3 pt-4">
              <CardTitle className="text-base font-semibold text-misa-ink">Required Documents</CardTitle>
              <CardDescription>Accepted formats: PDF, JPG, PNG. Maximum 10 MB each.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 px-5 pb-4 pt-0">
              {DOC_SLOTS[category].map((slot) => {
                const file = files[slot.key];
                const stored = !!onFile[slot.key] && !file;
                return (
                  <FileDropTarget key={slot.key} onFile={(f) => acceptFile(f, slot)} className="flex min-h-[3.5rem] flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md border border-misa-line px-3 py-2">
                    <div className="flex min-w-[9rem] flex-1 items-center gap-2.5">
                      <FileText className="h-5 w-5 shrink-0 text-misa-muted" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium leading-snug text-misa-ink">{slot.label}<Req /></p>
                        {file && <p className="truncate text-xs font-medium text-misa-success" title={file.name}>{file.name}</p>}
                        {stored && <p className="text-xs leading-snug text-misa-muted">Already on file. Upload a new one only to replace it.</p>}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {(file || stored) && (
                        <Badge className="hidden bg-misa-success-tint text-xs text-misa-success hover:bg-misa-success-tint sm:inline-flex">
                          <CheckCircle className="mr-1 h-3 w-3" />{file ? 'Attached' : 'On file'}
                        </Badge>
                      )}
                      {(file || (stored && onFileIds[slot.key])) && (
                        <Button type="button" size="sm" variant="outline" onClick={() => setPreview({ title: slot.label, file, docId: file ? undefined : onFileIds[slot.key], fileName: file?.name })}>
                          <Eye className="mr-1 h-3 w-3" />Preview
                        </Button>
                      )}
                      {file && (
                        <Button type="button" size="sm" variant="ghost" className="h-9 w-9 p-0 text-misa-danger hover:bg-misa-danger-tint hover:text-misa-danger" onClick={() => handleRemoveFile(slot)} aria-label={`Remove ${slot.label}`}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      {!file && (
                        <label className="cursor-pointer">
                          <input type="file" className="sr-only peer" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => handlePickFile(e, slot)} />
                          <Button type="button" size="sm" variant="outline" asChild className="peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2">
                            <span><Upload className="mr-1 h-3 w-3" />{stored ? 'Replace' : 'Upload'}</span>
                          </Button>
                        </label>
                      )}
                    </div>
                  </FileDropTarget>
                );
              })}
            </CardContent>
          </Card>

          <Card className="border-misa-line bg-white shadow-sm">
            <CardHeader className="space-y-0 px-5 pb-2 pt-4">
              <CardTitle className="text-base font-semibold text-misa-ink">Consent and declaration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 px-5 pb-4 pt-0">
              <div className="flex items-start gap-3">
                <input type="checkbox" id="wz-consent-data" className="mt-1 h-4 w-4 shrink-0 accent-misa-navy" checked={consentData} onChange={(e) => setConsentData(e.target.checked)} />
                <label htmlFor="wz-consent-data" className="cursor-pointer text-sm text-misa-ink">
                  <span className="font-semibold">I consent to MISA Zambia processing my personal data</span> for membership administration, as described in the <a href="/privacy/" target="_blank" rel="noopener" className="text-misa-blue underline">Privacy Policy</a>. I understand that our hosting and email providers may process it on servers outside Zambia.<Req />
                </label>
              </div>
              <div className="flex items-start gap-3">
                <input type="checkbox" id="wz-consent-comm" className="mt-1 h-4 w-4 shrink-0 accent-misa-navy" checked={consentComm} onChange={(e) => setConsentComm(e.target.checked)} />
                <label htmlFor="wz-consent-comm" className="cursor-pointer text-sm text-misa-ink">
                  I agree to receive membership-related communications from MISA Zambia by email and/or SMS.
                </label>
              </div>
              <Separator className="bg-misa-line" />
              <p className="text-xs leading-relaxed text-misa-muted">
                I declare that all information provided in this application is true and accurate to the best of my knowledge. I understand that providing false information may result in the rejection or cancellation of my membership.
              </p>
            </CardContent>
          </Card>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
            <Button type="button" variant="outline" onClick={() => { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }); }} disabled={submitting} className="h-11">
              Back
            </Button>
            <Button onClick={handleSubmit} disabled={submitting} className={`h-11 px-8 font-semibold ${navyButton}`}>
              {submitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Submitting...</> : 'Submit application'}
            </Button>
          </div>
        </div>
      ), false)}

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
