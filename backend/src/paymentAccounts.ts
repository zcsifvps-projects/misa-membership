/**
 * Where members send their money: the bank accounts and mobile-money numbers MISA's administrators set up in
 * Settings → Payments. Nothing about who receives the money is written in the code: the member's Subscription page
 * shows exactly what is stored here.
 *
 * Storage (no schema change): the list is one JSON value in `systemconfig` under PAYMENT_ACCOUNTS_KEY, and each
 * logo is its own row `payment_logo:<accountId>` (a small data: URL, resized in the browser before upload).
 *
 * The method TYPE (bank, Airtel Money, MTN MoMo, ...) is stored apart from the recipient's name and number: the
 * name is payment information, not the method's identity. A new kind of method only needs a new entry in
 * ACCOUNT_TYPES below; the pages render whatever list they are given.
 */
import { randomUUID } from 'crypto';

export const PAYMENT_ACCOUNTS_KEY = 'payment_accounts';
export const logoKey = (accountId: string) => `payment_logo:${accountId}`;
export const MAX_ACCOUNTS = 12;

export const ACCOUNT_TYPES = {
  bank: { label: 'Bank transfer', method: 'bank_transfer', mobile: false },
  airtel_money: { label: 'Airtel Money', method: 'mobile_money', mobile: true },
  mtn_momo: { label: 'MTN MoMo', method: 'mobile_money', mobile: true },
  zamtel_kwacha: { label: 'Zamtel Kwacha', method: 'mobile_money', mobile: true },
  other: { label: 'Other', method: 'other', mobile: false },
} as const;
export type AccountType = keyof typeof ACCOUNT_TYPES;
export const isAccountType = (v: unknown): v is AccountType => typeof v === 'string' && Object.prototype.hasOwnProperty.call(ACCOUNT_TYPES, v);

export interface PaymentAccount {
  id: string;
  type: AccountType;
  enabled: boolean;
  /** Only for type "other": what to call it (e.g. "Cash at the MISA office"). Other types use their own label. */
  label: string;
  /** Bank accounts only. */
  bankName: string;
  branch: string;
  /** Account name (bank) or recipient name (mobile money). */
  accountName: string;
  /** Account number (bank) or the mobile-money number. */
  accountNumber: string;
  /** Optional extra line, e.g. branch or SWIFT code, or "Use Send Money, not Pay Bill". */
  note: string;
  /** Changes whenever the logo changes (used in the logo URL so browsers fetch the new one). null = no logo. */
  logoVersion: string | null;
  updatedAt: string;
}

/** What a member sees: enabled accounts only, with a display label and a logo URL. */
export interface PublicPaymentAccount {
  id: string; type: AccountType; label: string; bankName: string; branch: string;
  accountName: string; accountNumber: string; note: string; logoUrl: string | null;
}

export const displayLabel = (a: Pick<PaymentAccount, 'type' | 'label'>): string =>
  a.type === 'other' ? (a.label || 'Other') : ACCOUNT_TYPES[a.type].label;

/** "Zanaco" for a bank, "Airtel Money" for mobile money: stored with a member's report so finance sees where it went. */
export const methodDetailFor = (a: PaymentAccount): string =>
  (a.type === 'bank' ? (a.bankName || 'Bank') : displayLabel(a)).slice(0, 80);

export const parseAccounts = (raw: string | null | undefined): PaymentAccount[] => {
  if (!raw) return [];
  try {
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    return list.filter((a) => a && typeof a.id === 'string' && isAccountType(a.type)).map((a) => ({
      id: a.id, type: a.type, enabled: a.enabled !== false,
      label: str(a.label), bankName: str(a.bankName), branch: str(a.branch),
      accountName: str(a.accountName), accountNumber: str(a.accountNumber), note: str(a.note),
      logoVersion: typeof a.logoVersion === 'string' ? a.logoVersion : null,
      updatedAt: typeof a.updatedAt === 'string' ? a.updatedAt : new Date(0).toISOString(),
    }));
  } catch {
    return [];
  }
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export const toPublic = (a: PaymentAccount): PublicPaymentAccount => ({
  id: a.id, type: a.type, label: displayLabel(a), bankName: a.bankName, branch: a.branch,
  accountName: a.accountName, accountNumber: a.accountNumber, note: a.note,
  logoUrl: a.logoVersion ? `/api/payments/accounts/${a.id}/logo?v=${a.logoVersion}` : null,
});

const LIMITS = { label: 60, bankName: 80, branch: 80, accountName: 100, accountNumber: 40, note: 200 } as const;

/**
 * Check what an administrator typed for one account. Returns the cleaned value, or the problems in plain words.
 * `existing` is the stored account when editing (keeps id, logo and enabled unless sent).
 */
export const validateAccount = (input: unknown, existing?: PaymentAccount): { value?: PaymentAccount; errors: string[] } => {
  const b = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const errors: string[] = [];
  const type = b.type === undefined && existing ? existing.type : b.type;
  if (!isAccountType(type)) return { errors: ['Choose the kind of payment method.'] };
  const field = (k: keyof typeof LIMITS) => {
    const v = b[k] === undefined && existing ? existing[k] : b[k];
    if (v !== undefined && v !== null && typeof v !== 'string') { errors.push(`${k} must be text.`); return ''; }
    const t = (v || '').replace(/\s+/g, ' ').trim();
    if (t.length > LIMITS[k]) errors.push(`${NAMES[k]} can be at most ${LIMITS[k]} characters.`);
    return t.slice(0, LIMITS[k]);
  };
  const value: PaymentAccount = {
    id: existing?.id || randomUUID(),
    type,
    enabled: typeof b.enabled === 'boolean' ? b.enabled : existing ? existing.enabled : true,
    label: field('label'),
    bankName: field('bankName'),
    branch: field('branch'),
    accountName: field('accountName'),
    accountNumber: field('accountNumber'),
    note: field('note'),
    logoVersion: existing?.logoVersion ?? null,
    updatedAt: new Date().toISOString(),
  };
  if (type === 'bank') {
    if (!value.bankName) errors.push('Enter the bank name.');
    if (!value.accountName) errors.push('Enter the account name.');
    if (!value.accountNumber) errors.push('Enter the account number.');
    else if (!/^[0-9A-Za-z][0-9A-Za-z \-/]*$/.test(value.accountNumber)) errors.push('The account number can contain only letters, digits, spaces, - and /.');
  } else if (ACCOUNT_TYPES[type].mobile) {
    if (!value.accountName) errors.push('Enter the recipient name (as it shows when the member sends money).');
    if (!value.accountNumber) errors.push('Enter the mobile-money number.');
    else if (!/^\+?[0-9][0-9 ]{6,18}$/.test(value.accountNumber)) errors.push('Enter the mobile-money number in digits, for example 097 123 4567 or +260 97 123 4567.');
    value.bankName = ''; value.branch = '';
  } else {
    if (!value.label) errors.push('Give this payment method a name, for example "Cash at the MISA office".');
    if (!value.accountName && !value.note) errors.push('Add the details members need (who to pay, or how).');
    value.bankName = ''; value.branch = '';
  }
  if (type !== 'other') value.label = '';
  return errors.length ? { errors } : { value, errors: [] };
};

const NAMES: Record<keyof typeof LIMITS, string> = {
  label: 'The name', bankName: 'The bank name', branch: 'The branch', accountName: 'The account or recipient name',
  accountNumber: 'The number', note: 'The extra note',
};

// ── Logos ────────────────────────────────────────────────────────────────────────────────────────
/** Max decoded size of a logo. The browser resizes logos to at most 256 px before upload, which is far smaller. */
export const MAX_LOGO_BYTES = 40 * 1024;
const LOGO_TYPES: Record<string, (b: Buffer) => boolean> = {
  'image/png': (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/jpeg': (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/webp': (b) => b.length > 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP',
};

/** A data: URL of a PNG, JPEG or WebP (no SVG: it can carry script). The bytes must match the declared type. */
export const parseLogo = (dataUrl: unknown): { mime?: string; bytes?: Buffer; error?: string } => {
  if (typeof dataUrl !== 'string') return { error: 'Choose a logo image.' };
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) return { error: 'The logo must be a PNG, JPG or WebP image.' };
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length === 0) return { error: 'The logo image is empty.' };
  if (bytes.length > MAX_LOGO_BYTES) return { error: 'The logo is too large. Use an image under 40 KB (it is resized automatically in the browser).' };
  if (!LOGO_TYPES[m[1]](bytes)) return { error: 'That file is not a valid PNG, JPG or WebP image.' };
  return { mime: m[1], bytes };
};

/** New order of accounts from a list of ids. Every existing id must appear exactly once. */
export const reorder = (accounts: PaymentAccount[], ids: unknown): PaymentAccount[] | null => {
  if (!Array.isArray(ids) || ids.length !== accounts.length || new Set(ids).size !== ids.length) return null;
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const out: PaymentAccount[] = [];
  for (const id of ids) { const a = typeof id === 'string' ? byId.get(id) : undefined; if (!a) return null; out.push(a); }
  return out;
};

// ── The member's reference ─────────────────────────────────────────────────────────────────────────
/**
 * What a member writes as the payment reference. Members with a member number use it (MZ-2026-0001). First-time
 * members do not have one yet (it is given when the membership starts), so they get a fixed code made from their
 * account id: MISA- plus its first 8 characters. Finance can search for either in Record payment.
 */
export const paymentReferenceFor = (u: { id: string; memberNumber?: string | null }): string =>
  u.memberNumber || `MISA-${u.id.replace(/-/g, '').slice(0, 8).toUpperCase()}`;

/** If `q` looks like a MISA-XXXXXXXX code, the lower-case id prefix to search for; otherwise null. */
export const idPrefixFromReference = (q: string): string | null => {
  const m = /^MISA-([0-9A-F]{8})$/i.exec(q.trim());
  return m ? m[1].toLowerCase() : null;
};
