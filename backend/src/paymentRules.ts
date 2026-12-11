/**
 * Money rules for manual (direct) payments. Pure functions: no database, no clock, no network, so every
 * rule here is unit-tested offline (tests/paymentRules.test.ts). The server calls these; it never trusts an
 * amount, tier or date sent by a browser.
 */

// ─── Payment mode ────────────────────────────────────────────────────────────────────────────────
export const PAYMENT_MODES = ['manual', 'online', 'both'] as const;
export type PaymentMode = (typeof PAYMENT_MODES)[number];
export const DEFAULT_PAYMENT_MODE: PaymentMode = 'manual';

/** Anything unknown or missing falls back to manual, the safe default. */
export const normalisePaymentMode = (value: unknown): PaymentMode => {
  const v = String(value ?? '').trim().toLowerCase();
  return (PAYMENT_MODES as readonly string[]).includes(v) ? (v as PaymentMode) : DEFAULT_PAYMENT_MODE;
};

export interface ModeRules {
  /** PrimePay initiate / status / return are allowed. In manual mode callbacks are acknowledged but ignored. */
  primePayAllowed: boolean;
  /** A member may tap "I've paid" and upload proof. */
  memberReportAllowed: boolean;
  /** Finance may record a payment received directly (cash at the office, bank, mobile-money transfer). */
  financeRecordAllowed: boolean;
  /** Finance may confirm or reject anything already reported (the queue never disappears on a switch). */
  financeReviewAllowed: boolean;
}

export const modeRules = (mode: PaymentMode): ModeRules => ({
  primePayAllowed: mode === 'online' || mode === 'both',
  memberReportAllowed: mode === 'manual' || mode === 'both',
  financeRecordAllowed: true,
  financeReviewAllowed: true,
});

// ─── Money arithmetic (whole ngwee, so 0.1 + 0.2 never causes a wrong comparison) ───────────────
export const toMinor = (amount: number): number => Math.round(Number(amount) * 100);
export const fromMinor = (minor: number): number => minor / 100;

/** Fee due: the configured category/tier price, halved for associate members. Returns null for a bad input. */
export const feeDue = (basePrice: number, isAssociate: boolean): number | null => {
  if (!Number.isFinite(basePrice) || basePrice <= 0) return null;
  const minor = toMinor(basePrice);
  return fromMinor(isAssociate ? Math.round(minor / 2) : minor);
};

export type AmountVerdict = 'insufficient' | 'exact' | 'over';
export interface AmountAssessment {
  verdict: AmountVerdict;
  /** True when finance may confirm it (exact or over). */
  accepted: boolean;
  shortfall: number;
  overpaidBy: number;
}

/** Below the fee: not accepted. Equal: accepted. Above: accepted, flagged as an overpayment. */
export const assessAmount = (paid: number, due: number): AmountAssessment => {
  const p = toMinor(paid);
  const d = toMinor(due);
  if (!Number.isFinite(p) || p <= 0) return { verdict: 'insufficient', accepted: false, shortfall: fromMinor(Math.max(d, 0)), overpaidBy: 0 };
  if (p < d) return { verdict: 'insufficient', accepted: false, shortfall: fromMinor(d - p), overpaidBy: 0 };
  if (p === d) return { verdict: 'exact', accepted: true, shortfall: 0, overpaidBy: 0 };
  return { verdict: 'over', accepted: true, shortfall: 0, overpaidBy: fromMinor(p - d) };
};

// ─── Membership dates ────────────────────────────────────────────────────────────────────────────
/** Same calendar day one year later. 29 February becomes 28 February in a non-leap year. */
export const addOneYear = (date: Date): Date => {
  const d = new Date(date.getTime());
  const month = d.getUTCMonth();
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  if (d.getUTCMonth() !== month) d.setUTCDate(0); // rolled into March: step back to the last day of February
  return d;
};

/**
 * Renewal: the new end date is max(current end date, payment date) + 1 year.
 * Paying early therefore keeps the unused days; paying late starts from the payment date.
 */
/** Members may renew from this many days before their end date (MISA, 10 Dec 2026). No grace period after it. */
export const RENEWAL_WINDOW_DAYS = 30;

/**
 * Where a member stands for renewal. `endDate` = end of their latest membership (null = never had one, so this is a
 * registration, not a renewal). Renewal is open from RENEWAL_WINDOW_DAYS before the end date, and stays open after it.
 */
export const renewalWindow = (endDate: Date | null | undefined, now: Date = new Date(), days: number = RENEWAL_WINDOW_DAYS) => {
  if (!endDate) return { endDate: null, opensAt: null, open: true, expired: false, daysLeft: null as number | null };
  const opensAt = new Date(endDate.getTime() - days * 24 * 60 * 60 * 1000);
  const msLeft = endDate.getTime() - now.getTime();
  return {
    endDate,
    opensAt,
    open: now.getTime() >= opensAt.getTime(),
    expired: msLeft < 0,
    daysLeft: msLeft < 0 ? 0 : Math.ceil(msLeft / (24 * 60 * 60 * 1000)),
  };
};

export const renewalEndDate = (currentEnd: Date | null | undefined, paymentDate: Date): Date => {
  const base = currentEnd && currentEnd.getTime() > paymentDate.getTime() ? currentEnd : paymentDate;
  return addOneYear(base);
};

/** Registration: the membership starts on the date the money was received (which may be in the past). */
export const registrationDates = (receivedAt: Date): { start: Date; end: Date } => ({ start: receivedAt, end: addOneYear(receivedAt) });

// ─── References and receipts ─────────────────────────────────────────────────────────────────────
/**
 * The key used to refuse a duplicate reference: trimmed, inner whitespace collapsed, upper-cased.
 * "ft 2412 9981" and "FT2412 9981 " are treated as different on purpose only when the digits/letters differ;
 * case and extra spaces never make a duplicate look new. Returns null when there is nothing usable.
 */
export const referenceKey = (reference: unknown): string | null => {
  const key = String(reference ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
  return key.length >= 3 && key.length <= 120 ? key : null;
};

export const RECEIPT_PATTERN = /^RCT-(\d{4})-(\d{4,})$/;

/** RCT-2026-0001: sequential per calendar year. */
export const formatReceiptNumber = (year: number, sequence: number): string =>
  `RCT-${String(year).padStart(4, '0')}-${String(sequence).padStart(4, '0')}`;

/** The next receipt number for `year`, given every receipt number already issued. */
export const nextReceiptNumber = (year: number, existing: Array<string | null | undefined>): string => {
  let highest = 0;
  for (const r of existing) {
    const m = RECEIPT_PATTERN.exec(String(r ?? ''));
    if (m && Number(m[1]) === year) highest = Math.max(highest, Number(m[2]));
  }
  return formatReceiptNumber(year, highest + 1);
};

/**
 * The next member number for `year` (MZ-YYYY-NNNN), from the HIGHEST number already issued that year, not a count:
 * a count reuses a number when an earlier account was deleted, which then fails the unique constraint for ever.
 */
export const nextMemberNumber = (year: number, existing: Array<string | null | undefined>): string => {
  let highest = 0;
  for (const r of existing) {
    const m = /^MZ-(\d{4})-(\d+)$/.exec(String(r ?? ''));
    if (m && Number(m[1]) === year) highest = Math.max(highest, Number(m[2]));
  }
  return `MZ-${year}-${String(highest + 1).padStart(4, '0')}`;
};

// ─── Who may do what with payments ───────────────────────────────────────────────────────────────
export type PaymentAction = 'record' | 'confirm' | 'reject' | 'cancel' | 'changeMode' | 'editInstructions' | 'createFinanceAccount' | 'readAll' | 'export';

/**
 * Segregation of duties, in one place so it can be tested: only finance records and confirms money;
 * admins read everything, may cancel with a reason, and run the settings. Members and guests do nothing here.
 */
export const roleMayDo = (role: string | undefined | null, action: PaymentAction): boolean => {
  if (role === 'finance') return ['record', 'confirm', 'reject', 'readAll', 'export'].includes(action);
  if (role === 'admin') return ['cancel', 'changeMode', 'editInstructions', 'createFinanceAccount', 'readAll', 'export'].includes(action);
  return false;
};

// ─── Where a member stands (decided on the server, shown on the Subscription page) ───────────────
/**
 * Membership status and payment status are kept apart: a membership can be expired while its renewal payment is
 * waiting for finance, for example.
 * - new: never had a membership (first payment after approval)
 * - active: running, renewal not open yet
 * - renewal_due: running, inside the renewal window
 * - expired: the end date has passed (no grace period)
 */
export type MembershipState = 'new' | 'active' | 'renewal_due' | 'expired';
export const membershipStateFrom = (w: { endDate: Date | null; open: boolean; expired: boolean }): MembershipState =>
  !w.endDate ? 'new' : w.expired ? 'expired' : w.open ? 'renewal_due' : 'active';

/** How long a confirmed payment is shown as "Payment verified" at the top of the page. */
export const VERIFIED_NOTICE_DAYS = 30;

export type PaymentState = 'not_submitted' | 'pending' | 'approved' | 'rejected';
export interface PaymentLike { id: string; status: string; createdAt: Date; confirmedAt?: Date | null; rejectedAt?: Date | null }

/**
 * The member's latest payment, as one status:
 * - pending: a report is waiting for finance (the newest waiting one is returned)
 * - rejected: the newest payment was marked "not found" (the member can correct and send again; the old one stays)
 * - approved: the newest payment was confirmed within VERIFIED_NOTICE_DAYS
 * - not_submitted: anything else. Cancelled payments and unfinished online attempts are ignored.
 */
export const paymentStateFrom = (payments: PaymentLike[], now: Date = new Date()): { state: PaymentState; paymentId: string | null } => {
  const relevant = payments.filter((p) => ['reported', 'completed', 'rejected'].includes(p.status));
  const at = (p: PaymentLike) => (p.confirmedAt || p.rejectedAt || p.createdAt).getTime();
  const waiting = relevant.filter((p) => p.status === 'reported').sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
  if (waiting) return { state: 'pending', paymentId: waiting.id };
  const latest = [...relevant].sort((a, b) => at(b) - at(a))[0];
  if (!latest) return { state: 'not_submitted', paymentId: null };
  if (latest.status === 'rejected') return { state: 'rejected', paymentId: latest.id };
  if (now.getTime() - at(latest) <= VERIFIED_NOTICE_DAYS * 24 * 60 * 60 * 1000) return { state: 'approved', paymentId: latest.id };
  return { state: 'not_submitted', paymentId: null };
};

/**
 * A member may pay a different amount from the fee only with a reason (e.g. "paid for two years", "bank charges").
 * Below the fee is still refused separately (assessAmount).
 */
export const amountNeedsReason = (paid: number, due: number | null): boolean => due !== null && toMinor(paid) !== toMinor(due);
