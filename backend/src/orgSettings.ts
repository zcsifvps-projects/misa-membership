// Organisation settings that administrators change in Settings > Organisation settings.
// Stored as one JSON value in the existing `systemconfig` table (key ORG_SETTINGS_KEY): no schema change.
// Pure rules only (defaults, validation); reading and writing the database happens in server.ts.

export const ORG_SETTINGS_KEY = 'org_settings';

export interface OrgSettings {
  /** Members can renew from this many days before their end date (no grace period after it). */
  renewalWindowDays: number;
  /** First renewal reminder, days before the end date. 0 = off. */
  firstReminderDays: number;
  /** Second renewal reminder, days before the end date. 0 = off. Must be closer to the end than the first. */
  secondReminderDays: number;
  /** One "your membership has expired" e-mail on the day it lapses. */
  sendExpiredNotice: boolean;
  /** Month the financial year starts (1 = January). Used for "This financial year" in Payments and exports. */
  financialYearStartMonth: number;
  /** Extra text at the end of payment confirmation e-mails (e.g. bank details, TPIN, thank-you line). */
  receiptFooter: string;
  /** When true, every administrator must turn on two-step sign-in before using the dashboard. */
  require2faAdmin: boolean;
  /** When true, every finance account must turn on two-step sign-in before using the dashboard. */
  require2faFinance: boolean;
  /** How long a staff (admin/finance) sign-in lasts, in hours. Members always get 12 hours. */
  staffSessionHours: number;
}

// The defaults are what the platform did before these settings existed (MISA's choices of 10 Dec 2026).
export const ORG_DEFAULTS: OrgSettings = {
  renewalWindowDays: 30,
  firstReminderDays: 0,
  secondReminderDays: 7,
  sendExpiredNotice: true,
  financialYearStartMonth: 1,
  receiptFooter: '',
  require2faAdmin: false,
  require2faFinance: false,
  staffSessionHours: 12,
};

const int = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  return Number.isInteger(n) ? n : null;
};

/** Merges a stored value with the defaults, dropping anything malformed (a damaged value never breaks the app). */
export const readOrgSettings = (raw: unknown): OrgSettings => {
  let parsed: Record<string, unknown> = {};
  try { parsed = typeof raw === 'string' ? JSON.parse(raw) : (raw as Record<string, unknown>) || {}; } catch { parsed = {}; }
  const { value } = validateOrgSettings(parsed, ORG_DEFAULTS);
  return value;
};

/**
 * Applies a (partial) change to the current settings. Returns the new settings and a list of problems in plain words.
 * Fields that are missing keep their current value. When there are problems nothing should be saved.
 */
export const validateOrgSettings = (input: Record<string, unknown>, current: OrgSettings): { value: OrgSettings; errors: string[] } => {
  const errors: string[] = [];
  const next: OrgSettings = { ...current };
  const has = (k: keyof OrgSettings) => Object.prototype.hasOwnProperty.call(input, k) && input[k] !== undefined;
  const range = (k: keyof OrgSettings, min: number, max: number, label: string, allowZero = false) => {
    if (!has(k)) return;
    const n = int(input[k]);
    if (n === null || (!(allowZero && n === 0) && (n < min || n > max))) {
      errors.push(`${label} must be ${allowZero ? `0 (off) or ` : ''}a whole number from ${min} to ${max}.`);
      return;
    }
    (next[k] as number) = n;
  };
  const bool = (k: keyof OrgSettings) => { if (has(k)) (next[k] as boolean) = input[k] === true || input[k] === 'true'; };

  range('renewalWindowDays', 7, 90, 'The renewal window');
  range('firstReminderDays', 8, 120, 'The first reminder', true);
  range('secondReminderDays', 1, 60, 'The second reminder', true);
  bool('sendExpiredNotice');
  range('financialYearStartMonth', 1, 12, 'The financial year start month');
  range('staffSessionHours', 1, 24, 'The staff sign-in length');
  bool('require2faAdmin');
  bool('require2faFinance');
  if (has('receiptFooter')) {
    const t = String(input.receiptFooter ?? '').replace(/\r\n/g, '\n').trim();
    if (t.length > 500) errors.push('The receipt footer can be at most 500 characters.');
    else next.receiptFooter = t;
  }
  if (next.firstReminderDays > 0 && next.secondReminderDays > 0 && next.firstReminderDays <= next.secondReminderDays) {
    errors.push('The first reminder must come earlier (more days before the end date) than the second.');
  }
  return { value: errors.length ? current : next, errors };
};

/** Reminder passes for the daily job, closest-to-the-end first (stage 2 = second reminder, stage 1 = first). */
export const reminderStages = (s: OrgSettings): Array<{ stage: number; days: number }> => [
  ...(s.secondReminderDays > 0 ? [{ stage: 2, days: s.secondReminderDays }] : []),
  ...(s.firstReminderDays > 0 ? [{ stage: 1, days: s.firstReminderDays }] : []),
];

/** Whether this role must have two-step sign-in turned on before it may use the dashboard. */
export const twoFactorRequiredFor = (s: OrgSettings, role: string): boolean =>
  (role === 'admin' && s.require2faAdmin) || (role === 'finance' && s.require2faFinance);

// ─── Personal e-mail notification choices (staff) ─────────────────────────────────────────────────────────
export const notifyKey = (userId: string) => `notify:${userId}`;
export interface NotifySettings {
  /** Finance: a member reported a payment. */
  paymentReported: boolean;
  /** Admin: an application was submitted or resubmitted. */
  applicationSubmitted: boolean;
}
export const NOTIFY_DEFAULTS: NotifySettings = { paymentReported: true, applicationSubmitted: true };
export const readNotifySettings = (raw: unknown): NotifySettings => {
  let p: Record<string, unknown> = {};
  try { p = typeof raw === 'string' ? JSON.parse(raw) : {}; } catch { p = {}; }
  return {
    paymentReported: typeof p.paymentReported === 'boolean' ? p.paymentReported : NOTIFY_DEFAULTS.paymentReported,
    applicationSubmitted: typeof p.applicationSubmitted === 'boolean' ? p.applicationSubmitted : NOTIFY_DEFAULTS.applicationSubmitted,
  };
};
