/**
 * MISA Zambia Membership Compliance Rules
 * Enforces organizational policies for membership registration
 */

export interface ComplianceCheckResult {
  isCompliant: boolean;
  violations: ComplianceViolation[];
}

export interface ComplianceViolation {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  field?: string;
}

// List of restricted occupations/roles that cannot join
const RESTRICTED_OCCUPATIONS = [
  'politician',
  'member of parliament',
  'mp',
  'senator',
  'minister',
  'government official',
  'police officer',
  'military',
  'armed forces',
  'secret service',
  'intelligence service',
  'cia',
  'mi5',
  'mi6',
];

// List of state-owned media organizations that cannot register as institutional members
const RESTRICTED_STATE_MEDIA = [
  'zambia national broadcasting corporation',
  'znbc',
  'zambia news and information services',
  'znis',
  'times of zambia',
  'daily mail',
  'state broadcaster',
  'government media',
  'government owned',
  'state owned media',
];

/**
 * Check if an individual applicant violates compliance rules
 */
export const validateIndividualCompliance = (
  applicantData: {
    jobTitle?: string;
    currentEmployer?: string;
    organization?: string;
  }
): ComplianceCheckResult => {
  const violations: ComplianceViolation[] = [];

  const jobTitle = (applicantData.jobTitle || '').toLowerCase();
  const employer = (applicantData.currentEmployer || '').toLowerCase();

  // Check if job title contains restricted occupations
  if (RESTRICTED_OCCUPATIONS.some(occ => jobTitle.includes(occ))) {
    violations.push({
      code: 'RESTRICTED_OCCUPATION',
      severity: 'error',
      message: `Individuals in government, military, or law enforcement positions cannot register for MISA membership.`,
      field: 'jobTitle'
    });
  }

  // Check if employer is a government/military organization
  const governmentKeywords = ['police', 'military', 'armed forces', 'government', 'secret service', 'intelligence'];
  if (governmentKeywords.some(keyword => employer.includes(keyword))) {
    violations.push({
      code: 'GOVERNMENT_EMPLOYEE',
      severity: 'error',
      message: 'Employees of government, military, or security services cannot register for membership.',
      field: 'currentEmployer'
    });
  }

  return {
    isCompliant: violations.length === 0,
    violations
  };
};

/**
 * Check if an institutional applicant violates compliance rules
 */
export const validateInstitutionalCompliance = (
  applicantData: {
    organization?: string;
    organizationType?: string;
    ownership?: string;
    mediaPlatformType?: string;
  }
): ComplianceCheckResult => {
  const violations: ComplianceViolation[] = [];

  const orgName = (applicantData.organization || '').toLowerCase();
  const ownership = (applicantData.ownership || '').toLowerCase();
  const orgType = (applicantData.organizationType || '').toLowerCase();

  // Check if organization is state-owned media
  if (RESTRICTED_STATE_MEDIA.some(media => orgName.includes(media))) {
    violations.push({
      code: 'STATE_OWNED_MEDIA',
      severity: 'error',
      message: 'State-owned media houses cannot register as institutional members of MISA.',
      field: 'organization'
    });
  }

  // Check ownership field for state ownership
  if (ownership.includes('state') || ownership.includes('government')) {
    violations.push({
      code: 'STATE_OWNERSHIP',
      severity: 'error',
      message: 'State-owned organizations cannot register for institutional membership.',
      field: 'ownership'
    });
  }

  // Additional check on organization type for media
  if (orgType.includes('media') && (ownership.includes('state') || ownership.includes('government'))) {
    violations.push({
      code: 'STATE_MEDIA_OWNERSHIP',
      severity: 'error',
      message: 'Government-owned media organizations are not eligible for MISA institutional membership.',
      field: 'mediaPlatformType'
    });
  }

  return {
    isCompliant: violations.length === 0,
    violations
  };
};

/**
 * Check if student applicant meets verification requirements
 */
export const validateStudentCompliance = (
  applicantData: {
    supervisorName?: string;
    supervisorEmail?: string;
    supervisorPhone?: string;
    supervisorVerificationStatus?: string;
  }
): ComplianceCheckResult => {
  const violations: ComplianceViolation[] = [];

  // Student membership requires school/institution endorsement
  if (!applicantData.supervisorName || !applicantData.supervisorEmail) {
    violations.push({
      code: 'MISSING_SCHOOL_ENDORSEMENT',
      severity: 'error',
      message: 'Student membership requires verification and endorsement from your school or educational institution.',
      field: 'supervisorName'
    });
  }

  // Verify that school endorsement is confirmed
  if (applicantData.supervisorVerificationStatus !== 'verified') {
    violations.push({
      code: 'UNVERIFIED_ENDORSEMENT',
      severity: 'error',
      message: 'School or institutional endorsement must be verified before student membership can be approved.',
      field: 'supervisorVerificationStatus'
    });
  }

  return {
    isCompliant: violations.length === 0,
    violations
  };
};

/**
 * Perform comprehensive compliance check based on membership category and tier
 */
export const performComplianceCheck = (
  membershipCategory: 'individual' | 'institutional',
  membershipTier: string,
  applicantData: any
): ComplianceCheckResult => {
  const allViolations: ComplianceViolation[] = [];

  // Individual membership checks
  if (membershipCategory === 'individual') {
    const individualCheck = validateIndividualCompliance(applicantData);
    allViolations.push(...individualCheck.violations);

    // Student tier requires additional verification
    if (membershipTier === 'student') {
      const studentCheck = validateStudentCompliance(applicantData);
      allViolations.push(...studentCheck.violations);
    }
  }

  // Institutional membership checks
  if (membershipCategory === 'institutional') {
    const institutionalCheck = validateInstitutionalCompliance(applicantData);
    allViolations.push(...institutionalCheck.violations);
  }

  return {
    isCompliant: allViolations.length === 0,
    violations: allViolations
  };
};

/**
 * Get a human-readable summary of compliance violations
 */
export const getComplianceSummary = (result: ComplianceCheckResult): string => {
  if (result.isCompliant) {
    return 'All compliance checks passed.';
  }

  const errorCount = result.violations.filter(v => v.severity === 'error').length;
  const warningCount = result.violations.filter(v => v.severity === 'warning').length;

  let summary = `Compliance check failed with ${errorCount} error(s)`;
  if (warningCount > 0) {
    summary += ` and ${warningCount} warning(s)`;
  }
  summary += ':';

  const messages = result.violations.map(v => `• ${v.message}`).join('\n');
  return summary + '\n' + messages;
};
