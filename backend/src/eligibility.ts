/**
 * Eligibility screen for INDIVIDUAL applications (journalists may not be in government, military or law
 * enforcement posts). It used to match plain substrings, so the letters "mp" blocked "Computer Technician",
 * "Campaign Manager" and "Employment Officer". Matching is now by whole word or whole phrase.
 */

const JOB_TITLE_TERMS = ['politician', 'member of parliament', 'mp', 'senator', 'minister', 'government official', 'police', 'military', 'armed forces', 'secret service'];
const EMPLOYER_TERMS = ['police', 'military', 'armed forces', 'government', 'secret service'];

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when `term` appears in `text` as a whole word/phrase (a plural "s" is allowed: "ministers", "MPs"). */
export const containsWholeTerm = (text: string, term: string): boolean => {
  const pattern = term.split(/\s+/).map(escapeRegExp).join('\\s+');
  return new RegExp(`(^|[^a-z0-9])${pattern}(s)?($|[^a-z0-9])`, 'i').test(text || '');
};

export interface EligibilityViolation { code: string; message: string }

export const screenIndividualApplicant = (jobTitle?: string | null, currentEmployer?: string | null): EligibilityViolation[] => {
  const violations: EligibilityViolation[] = [];
  const title = String(jobTitle || '');
  const employer = String(currentEmployer || '');
  if (JOB_TITLE_TERMS.some((t) => containsWholeTerm(title, t))) {
    violations.push({ code: 'RESTRICTED_OCCUPATION', message: 'Individuals in government, military, or law enforcement positions cannot register.' });
  }
  if (EMPLOYER_TERMS.some((t) => containsWholeTerm(employer, t))) {
    violations.push({ code: 'GOVERNMENT_EMPLOYEE', message: 'Employees of government, military, or security services cannot register.' });
  }
  return violations;
};
