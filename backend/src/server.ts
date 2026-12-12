import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import type { Prisma } from '@prisma/client';
import { normalisePaymentMode, modeRules, DEFAULT_PAYMENT_MODE, PAYMENT_MODES, type PaymentMode, feeDue, assessAmount, referenceKey, renewalWindow, membershipStateFrom, paymentStateFrom, amountNeedsReason, renewalEndDate, addOneYear } from './paymentRules';
import { PAYMENT_ACCOUNTS_KEY, MAX_ACCOUNTS, ACCOUNT_TYPES, type PaymentAccount, parseAccounts, toPublic, validateAccount, displayLabel, methodDetailFor, parseLogo, logoKey, reorder, paymentReferenceFor, idPrefixFromReference } from './paymentAccounts';
import { screenIndividualApplicant } from './eligibility';
import { ApiError, applyPaymentToMembership, assignMemberNumberTx, confirmInTx } from './paymentService';
import https from 'https';
import { randomUUID as uuidv4 } from 'crypto';
import path from 'path';
import fs from 'fs';
import { createBackupEncryptor, MIN_PASSPHRASE_LENGTH } from './backupCrypto';
import { verifyTotp, generateTotpSecret, otpauthUri, encryptSecret, decryptSecret, generateRecoveryCodes, consumeRecoveryCode } from './totp';
import { pipeline as streamPipeline } from 'stream/promises';
import zlib from 'zlib';
import { execFile } from 'child_process';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { initiateCollection, fetchCollectionStatus, initiateCardPayment, mapCollectionStatus, type PrimePayCallbackPayload } from './primePayIntegration';
import crypto from 'crypto';
import { sendEmail, isEmailConfigured } from './mailer';
import { paymentReportedEmail, paymentConfirmedEmail, paymentNotFoundEmail, financePaymentReportedEmail, welcomeEmail, applicationApprovedEmail, applicationRejectedEmail, infoRequestedEmail, paymentReceiptEmail, passwordResetEmail, announcementEmail, applicationUnderReviewEmail, memberInviteEmail, draftReminderEmail, renewalReminderEmail, membershipExpiredEmail, accountDeletedEmail, adminApplicationSubmittedEmail } from './emailTemplates';
import rateLimit from 'express-rate-limit';
import { readPageRequest, clampPage, pageResult, endOfDayIfDateOnly } from './paging';
import { ORG_SETTINGS_KEY, OrgSettings, readOrgSettings, validateOrgSettings, reminderStages, twoFactorRequiredFor, notifyKey, readNotifySettings, NotifySettings } from './orgSettings';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const app = express();
// Trust exactly one proxy hop (nginx) so express-rate-limit reads the real client IP
// from X-Forwarded-For without allowing clients to spoof it.
app.set('trust proxy', 1);
const prisma = new PrismaClient();
const PORT = process.env.PORT || 3002;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is not set in environment. Refusing to start.');
  process.exit(1);
}
const APP_BASE_URL = process.env.APP_BASE_URL || 'http://localhost:8080';
// Production must be configured explicitly: links in e-mails, CORS and the database all depend on these.
// A development default (localhost) silently reaching members would be worse than refusing to start.
if (process.env.NODE_ENV === 'production') {
  const problems: string[] = [];
  if (!process.env.DATABASE_URL) problems.push('DATABASE_URL is not set');
  if (!process.env.APP_BASE_URL) problems.push('APP_BASE_URL is not set');
  else if (!/^https:\/\//.test(process.env.APP_BASE_URL) || /localhost|127\.0\.0\.1/.test(process.env.APP_BASE_URL)) problems.push('APP_BASE_URL must be the public https address');
  if ((JWT_SECRET as string).length < 32) problems.push('JWT_SECRET must be at least 32 characters');
  if (problems.length) {
    console.error(`FATAL: production configuration is incomplete: ${problems.join('; ')}. Refusing to start.`);
    process.exit(1);
  }
}
const PRIMEPAY_API_KEY = process.env.PRIMEPAY_API_KEY || '';
const PRIMEPAY_CALLBACK_USERNAME = process.env.PRIMEPAY_CALLBACK_USERNAME || '';
const PRIMEPAY_CALLBACK_PASSWORD = process.env.PRIMEPAY_CALLBACK_PASSWORD || '';

// ─── Security baseline ───────────────────────────────────────────────────────────────────────────
const IS_PROD = process.env.NODE_ENV === 'production';
app.disable('x-powered-by');

// CORS: only this site (and, in development, localhost) may call the API from a browser. Before, ANY website
// could. Production: CORS_ORIGINS in server/.env, comma separated, e.g. https://misamembership.online
const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || APP_BASE_URL).split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)
);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true); // same-origin requests, curl and PrimePay's server-to-server callbacks send no Origin
    const o = origin.replace(/\/$/, '');
    if (allowedOrigins.has(o)) return cb(null, true);
    if (!IS_PROD && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o)) return cb(null, true);
    return cb(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
}));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  if (req.path.startsWith('/api/')) res.setHeader('Cache-Control', 'no-store'); // API replies carry personal data
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  next();
});

app.use(express.json({ limit: '1mb' }));

// Internal details (table names, query fragments, file paths) stay in the server log. In production the
// browser only gets a generic message; in development it still gets the real one so bugs are easy to find.
const publicError = (err: unknown): string => {
  console.error('[error]', err instanceof Error ? (err.stack || err.message).slice(0, 1500) : err);
  return IS_PROD ? 'Something went wrong. Please try again.' : String(err);
};

// Who is acting, taken from the verified login token, never from the request body (the body can be forged).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const actorOf = (req: express.Request): { userId: string; userName: string; userEmail: string } => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const u = (req as any).user;
  return { userId: u?.id || 'system', userName: u?.email || 'System', userEmail: u?.email || '' };
};

// Two-factor sign-in (TOTP). The secret is encrypted in the database with TOTP_ENCRYPTION_KEY, or JWT_SECRET if that is
// not set. After 5 wrong codes an account is locked for 15 minutes, on top of the per-address login limiter.
const TOTP_KEY = (process.env.TOTP_ENCRYPTION_KEY || JWT_SECRET) as string;
const twoFactorFailures = new Map<string, { count: number; until: number }>();
const twoFactorLocked = (id: string): boolean => {
  const f = twoFactorFailures.get(id);
  if (!f) return false;
  if (f.until && f.until < Date.now()) { twoFactorFailures.delete(id); return false; }
  return f.count >= 5;
};
const twoFactorFailed = (id: string) => {
  const f = twoFactorFailures.get(id) || { count: 0, until: 0 };
  f.count += 1; f.until = Date.now() + 15 * 60 * 1000;
  twoFactorFailures.set(id, f);
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many login attempts. Please try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: 'Too many payment requests. Please wait a moment.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Password reset / set-password / forgot-password: slows guessing and stops email flooding.
const authFlowLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { error: 'Too many attempts. Please try again in a few minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const uploadLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  message: { error: 'Too many uploads. Please wait a few minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// General brake on the whole API (abuse and scraping). Payment callbacks are exempt: they come from PrimePay.
app.use('/api', rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  skip: (req) => req.path.endsWith('/callback'),
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true,
  legacyHeaders: false,
}));

// ─── Organisation settings (Settings > Organisation settings) ─────────────────────────────────────
// Read on most requests (two-step policy), so cached for 30 seconds; a save clears the cache at once.
let orgSettingsCache: { at: number; value: OrgSettings } | null = null;
const getOrgSettings = async (): Promise<OrgSettings> => {
  if (orgSettingsCache && Date.now() - orgSettingsCache.at < 30_000) return orgSettingsCache.value;
  const row = await prisma.systemconfig.findUnique({ where: { key: ORG_SETTINGS_KEY } });
  const value = readOrgSettings(row?.value);
  orgSettingsCache = { at: Date.now(), value };
  return value;
};
const getNotifySettings = async (userId: string): Promise<NotifySettings> => {
  const row = await prisma.systemconfig.findUnique({ where: { key: notifyKey(userId) } });
  return readNotifySettings(row?.value);
};

// ─── Authentication ──────────────────────────────────────────────────────────────────────────────
const JWT_ISSUER = 'misa-membership';
const JWT_AUDIENCE = 'misa-members';
const JWT_SIGN_OPTIONS: jwt.SignOptions = { expiresIn: '12h', issuer: JWT_ISSUER, audience: JWT_AUDIENCE, algorithm: 'HS256' };
const JWT_VERIFY_OPTIONS: jwt.VerifyOptions = { issuer: JWT_ISSUER, audience: JWT_AUDIENCE, algorithms: ['HS256'] };

// Reset / invite tokens are stored as a SHA-256 hash, so a leaked database or backup holds no working links.
const hashToken = (raw: string): string => crypto.createHash('sha256').update(raw).digest('hex');

// Spent on "unknown email" so it takes as long as "wrong password" (no timing difference to probe accounts).
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('not-a-real-password', 12);

// Optional: limit ADMIN accounts to known networks. ADMIN_ALLOWED_IPS="41.1.2.3,41.4.5.6" in server/.env.
// Empty (the default) means no restriction. Applied to admin sign-in AND to every admin request.
const adminAllowedIps = new Set((process.env.ADMIN_ALLOWED_IPS || '').split(',').map((s) => s.trim()).filter(Boolean));
const adminNetworkAllowed = (req: express.Request): boolean => adminAllowedIps.size === 0 || adminAllowedIps.has(req.ip || '');

type SessionUser = { id: string; email: string; role: string; membershipStatus: string; totpEnabled: boolean };

// Checks signature, issuer, audience and expiry, then that the account still exists and that the token was
// issued after the last password reset. The role comes from the database on every request, so removing
// someone's admin rights (or deleting them) takes effect at once instead of when their token expires.
const verifySession = async (token: string): Promise<SessionUser | null> => {
  try {
    const payload = jwt.verify(token, JWT_SECRET, JWT_VERIFY_OPTIONS) as jwt.JwtPayload;
    if (!payload?.id) return null;
    const account = await prisma.user.findUnique({
      where: { id: String(payload.id) },
      select: { id: true, email: true, role: true, membershipStatus: true, tokenValidAfter: true, totpEnabled: true },
    });
    if (!account) return null;
    if (account.tokenValidAfter && (payload.iat || 0) * 1000 < account.tokenValidAfter.getTime()) return null;
    return { id: account.id, email: account.email, role: account.role, membershipStatus: account.membershipStatus, totpEnabled: !!account.totpEnabled };
  } catch {
    return null;
  }
};

const authenticateToken = async (req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    res.status(401).json({ error: 'Access token required' });
    return;
  }
  const session = await verifySession(token);
  if (!session) {
    res.status(403).json({ error: 'Invalid or expired token' });
    return;
  }
  // A deactivated finance account cannot do anything (its sessions were also ended when it was deactivated).
  if (session.role === 'finance' && session.membershipStatus === 'inactive') {
    res.status(403).json({ code: 'ACCOUNT_DEACTIVATED', error: 'This account has been deactivated. Contact an administrator.' });
    return;
  }
  // Organisation policy "two-step sign-in required": until it is on, the account can only set it up and see itself.
  if ((session.role === 'admin' || session.role === 'finance') && !session.totpEnabled) {
    try {
      if (twoFactorRequiredFor(await getOrgSettings(), session.role)) {
        const path = (req.originalUrl || '').split('?')[0];
        const allowed = path === '/api/auth/me' || path === '/api/auth/logout' || path.startsWith('/api/auth/2fa/') || path.startsWith('/api/me/security') || path === '/api/config/org';
        if (!allowed) {
          res.status(403).json({ code: 'TWO_FACTOR_SETUP_REQUIRED', error: 'Turn on two-step sign-in in My account before continuing. MISA requires it for your role.' });
          return;
        }
      }
    } catch { /* settings unreadable: do not lock people out */ }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (req as any).user = session;
  next();
};

const requireAdmin = (req: express.Request, res: express.Response, next: express.NextFunction): void => {
  authenticateToken(req, res, () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((req as any).user?.role !== 'admin') {
      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    if (!adminNetworkAllowed(req)) {
      res.status(403).json({ error: 'Admin access is not allowed from this network.' });
      return;
    }
    next();
  });
};


// Finance records and confirms money; it is deliberately NOT an admin. Only finance passes this one.
const requireFinance = (req: express.Request, res: express.Response, next: express.NextFunction): void => {
  authenticateToken(req, res, () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((req as any).user?.role !== 'finance') {
      res.status(403).json({ error: 'Finance access required' });
      return;
    }
    next();
  });
};

// Admin or finance (for read-only payment views). Admins still pass the optional network allow-list.
const requireStaff = (req: express.Request, res: express.Response, next: express.NextFunction): void => {
  authenticateToken(req, res, () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const role = (req as any).user?.role;
    if (role !== 'admin' && role !== 'finance') {
      res.status(403).json({ error: 'Staff access required' });
      return;
    }
    if (role === 'admin' && !adminNetworkAllowed(req)) {
      res.status(403).json({ error: 'Admin access is not allowed from this network.' });
      return;
    }
    next();
  });
};

// ─── Set-password / invite helpers ───────────────────────────────────────────
// Members added by an admin have no password. They get an emailed link (24h) to create one.
// A short per-user cooldown stops repeated clicks / login attempts from spamming inboxes.
// (In-memory: resets when the server restarts, which is fine for this purpose.)
const authEmailLastSent = new Map<string, number>();
const AUTH_EMAIL_COOLDOWN_MS = 2 * 60 * 1000;
const authEmailCoolingDown = (userId: string): boolean => {
  const last = authEmailLastSent.get(userId) || 0;
  if (Date.now() - last < AUTH_EMAIL_COOLDOWN_MS) return true;
  authEmailLastSent.set(userId, Date.now());
  return false;
};

const sendSetPasswordInvite = async (user: { id: string; email: string; firstName: string; lastName: string }): Promise<void> => {
  const token = crypto.randomBytes(32).toString('hex');
  const expiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
  await prisma.user.update({ where: { id: user.id }, data: { resetToken: hashToken(token), resetTokenExpiry: expiry } });
  const e = memberInviteEmail(`${user.firstName} ${user.lastName}`, `${APP_BASE_URL}/reset-password?token=${token}`);
  sendEmail(user.email, e.subject, e.html).catch(() => {});
};

// Authentication routes
// Forgot password — generates a reset token and emails a reset link.
// Always returns success (does not reveal whether the email exists).
app.post('/api/auth/forgot-password', authFlowLimiter, async (req, res) => {
  try {
    const { email } = req.body as { email?: string };
    if (!email) return res.status(400).json({ error: 'Email is required' });
    const user = await prisma.user.findUnique({ where: { email: String(email).toLowerCase().trim() } });
    if (user && !authEmailCoolingDown(user.id)) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
      await prisma.user.update({ where: { id: user.id }, data: { resetToken: hashToken(token), resetTokenExpiry: expiry } });
      const resetUrl = `${APP_BASE_URL}/reset-password?token=${token}`;
      const e = passwordResetEmail(`${user.firstName} ${user.lastName}`, resetUrl);
      sendEmail(user.email, e.subject, e.html).catch(() => {});
    }
    // Always success — don't leak which emails exist.
    res.json({ success: true, message: 'If an account exists for that email, a reset link has been sent.' });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Reset password — validates the token + expiry, sets the new password.
// Used for both "forgot password" links and first-time "set your password" invites.
// Only the NEWEST link works (one token per user), so an older email gets a clear message.
const setOrResetPassword = async (req: express.Request, res: express.Response) => {
  try {
    const { token, password } = req.body as { token?: string; password?: string };
    if (!token || !password) return res.status(400).json({ error: 'Token and new password are required' });
    if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const user = await prisma.user.findFirst({ where: { resetToken: hashToken(String(token)) } });
    if (!user) {
      return res.status(400).json({
        error: 'This link is no longer valid. If you received more than one email from us, use the link in the most recent one, or request a new link from the login page.',
      });
    }
    if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
      return res.status(400).json({ error: 'This link has expired. Please request a new one from the login page ("Forgot password?").' });
    }
    const hashed = await bcrypt.hash(String(password), 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed, resetToken: null, resetTokenExpiry: null, tokenValidAfter: new Date() },
    });
    res.json({ success: true, message: 'Your password has been set. You can now log in.' });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
};
app.post('/api/auth/reset-password', authFlowLimiter, setOrResetPassword);
app.post('/api/auth/set-password', authFlowLimiter, setOrResetPassword);

// Public endpoint: limit sign-ups per IP so it cannot be used to flood the database or send mail.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: { error: 'Too many sign-up attempts from this connection. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/auth/register', registerLimiter, async (req, res) => {
  try {
    const { email: rawEmail, password, firstName, lastName } = req.body;

    // SECURITY: the client never chooses privilege. Before this, anyone could POST { "role": "admin" }
    // to this public endpoint and get an admin account. New accounts are always plain members, and the
    // tier is derived from the category: students -> student, organisations -> institutional, and
    // individuals start at bronze (MISA assigns the real tier at approval).
    const role = 'member';
    const requestedCategory = String(req.body.membershipCategory || 'individual').toLowerCase();
    const requestedTier = String(req.body.membershipTier || '').toLowerCase();
    const membershipCategory = requestedCategory === 'institutional' ? 'institutional' : 'individual';
    const membershipTier =
      membershipCategory === 'institutional' ? 'institutional'
      : (requestedCategory === 'student' || requestedTier === 'student') ? 'student'
      : 'bronze';
    const email = String(rawEmail || '').trim().toLowerCase();

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'Email, password, firstName, and lastName are required' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(409).json({ error: 'User with this email already exists' });
    }

    // Hash password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create user
    const user = await prisma.user.create({
      data: {
        id: uuidv4(),
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role,
        membershipTier,
        membershipCategory,
        membershipStatus: 'pending',
        registrationStatus: 'draft',
        lastLogin: new Date()   // signing up signs you in, so the profile must not say "Never"
      },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        membershipStatus: true,
        membershipTier: true,
        memberNumber: true,
        isAssociate: true,
        membershipCategory: true,
        createdAt: true
      }
    });

    // Log registration
    await logAction({
      action: 'user.register',
      category: 'auth',
      userId: user.id,
      userName: `${user.firstName} ${user.lastName}`,
      userEmail: user.email,
      userRole: user.role,
      targetId: user.id,
      targetType: 'user',
      targetName: `${user.firstName} ${user.lastName}`,
      description: `User registered with ${user.membershipCategory} ${user.membershipTier} membership`,
      severity: 'info'
    });

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, membershipStatus: user.membershipStatus },
      JWT_SECRET,
      JWT_SIGN_OPTIONS
    );

    // (The welcome email is sent when the application is submitted, not at sign-up.)
    res.status(201).json({ user: { ...user, registrationStatus: 'draft' }, token });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

app.post('/api/auth/login', loginLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = await prisma.user.findUnique({ where: { email: String(email).toLowerCase().trim() } });
    if (!user) {
      await bcrypt.compare(String(password), DUMMY_PASSWORD_HASH);
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    // Account added by an admin: no password yet. Email a set-password link automatically.
    if (!user.password) {
      const justSent = authEmailCoolingDown(user.id);
      if (!justSent) {
        try { await sendSetPasswordInvite(user); } catch (e) { console.error('Auto invite failed:', e); }
      }
      return res.status(403).json({
        code: 'PASSWORD_NOT_SET',
        error: justSent
          ? 'Your account was set up by MISA and has no password yet. We emailed you a link a moment ago - please check your inbox (and spam folder).'
          : 'Your account was set up by MISA and has no password yet. We have just emailed you a link to create one - please check your inbox (and spam folder).',
      });
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    if (user.role === 'admin' && !adminNetworkAllowed(req)) {
      return res.status(403).json({ error: 'Admin sign-in is not allowed from this network.' });
    }
    if (user.role === 'finance' && user.membershipStatus === 'inactive') {
      return res.status(403).json({ code: 'ACCOUNT_DEACTIVATED', error: 'This account has been deactivated. Contact an administrator.' });
    }

    // Second step for accounts with two-factor sign-in turned on: a 6-digit app code, or a one-time recovery code.
    if (user.totpEnabled && user.totpSecret) {
      if (twoFactorLocked(user.id)) {
        return res.status(429).json({ code: '2FA_LOCKED', error: 'Too many wrong codes. Try again in 15 minutes.' });
      }
      const otp = String(req.body?.otp ?? '').trim();
      if (!otp) {
        return res.status(401).json({ code: '2FA_REQUIRED', error: 'Enter the 6-digit code from your authenticator app.' });
      }
      let codeOk = false;
      try { codeOk = verifyTotp(decryptSecret(user.totpSecret, TOTP_KEY), otp); } catch (e) { console.error('2FA secret could not be read:', e instanceof Error ? e.message : e); }
      if (!codeOk && user.totpRecoveryCodes) {
        try {
          const left = consumeRecoveryCode(JSON.parse(user.totpRecoveryCodes) as string[], otp);
          if (left) {
            codeOk = true;
            await prisma.user.update({ where: { id: user.id }, data: { totpRecoveryCodes: JSON.stringify(left) } });
            await logAction({ action: 'auth.2fa.recovery_used', category: 'auth', userId: user.id, userName: `${user.firstName} ${user.lastName}`, userEmail: user.email, userRole: user.role, description: `A recovery code was used to sign in (${left.length} left)`, ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'warning' });
          }
        } catch { /* unreadable recovery codes: treat as no match */ }
      }
      if (!codeOk) {
        twoFactorFailed(user.id);
        await logAction({ action: 'auth.2fa.failed', category: 'auth', userId: user.id, userName: `${user.firstName} ${user.lastName}`, userEmail: user.email, userRole: user.role, description: 'Wrong two-factor code at sign-in', ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'warning' });
        return res.status(401).json({ code: '2FA_INVALID', error: 'That code is not correct. Try the newest code in your app.' });
      }
      twoFactorFailures.delete(user.id);
    }

    // Update last login
    const loginTime = new Date();
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: loginTime }
    });

    // Generate JWT token. Staff sign-ins last as long as Organisation settings say (default 12 h); members 12 h.
    const isStaffLogin = user.role === 'admin' || user.role === 'finance';
    const signOptions: jwt.SignOptions = isStaffLogin
      ? { ...JWT_SIGN_OPTIONS, expiresIn: `${(await getOrgSettings()).staffSessionHours}h` }
      : JWT_SIGN_OPTIONS;
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
        membershipStatus: user.membershipStatus
      },
      JWT_SECRET,
      signOptions
    );

    // Log login
    await logAction({
      action: 'user.login',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'auth',
      userId: user.id,
      userName: `${user.firstName} ${user.lastName}`,
      userEmail: user.email,
      userRole: user.role,
      description: 'User logged in successfully',
      severity: 'info'
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        membershipStatus: user.membershipStatus,
        membershipTier: user.membershipTier,
        memberNumber: user.memberNumber,
        isAssociate: user.isAssociate,
        membershipCategory: user.membershipCategory,
        registrationStatus: user.registrationStatus,
        phone: user.phone,
        organization: user.organization,
        jobTitle: user.jobTitle,
        avatar: user.avatar,
        lastLogin: loginTime
      },
      token
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/logout', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = (req as any).user as jwt.JwtPayload;
    
    // Log logout
    const dbUser = await prisma.user.findUnique({ where: { id: user.id as string }, select: { firstName: true, lastName: true } });
    const logoutUserName = dbUser ? `${dbUser.firstName} ${dbUser.lastName}` : (user.email as string);
    await logAction({
      action: 'user.logout',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'auth',
      userId: user.id as string,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      userName: logoutUserName,
      userEmail: user.email as string,
      userRole: user.role as string,
      description: 'User logged out',
      severity: 'info'
    });

    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Logout failed' });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const user = (req as any).user as jwt.JwtPayload;
    
    const userData = await prisma.user.findUnique({
      where: { id: user.id as string },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        role: true,
        membershipStatus: true,
        membershipTier: true,
        memberNumber: true,
        isAssociate: true,
        membershipCategory: true,
        avatar: true,
        phone: true,
        address: true,
        city: true,
        country: true,
        postalCode: true,
        dateOfBirth: true,
        organization: true,
        jobTitle: true,
        bio: true,
        createdAt: true,
        updatedAt: true,
        lastLogin: true,
        registrationStatus: true,
        registrationDate: true,
        approvalDate: true,
        approvedBy: true
      }
    });

    if (!userData) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Staff whose role requires two-step sign-in and who have not turned it on yet: the app shows only My account.
    const session = (req as any).user as SessionUser; // eslint-disable-line @typescript-eslint/no-explicit-any
    const twoFactorSetupRequired = (userData.role === 'admin' || userData.role === 'finance') && !session.totpEnabled
      && twoFactorRequiredFor(await getOrgSettings(), userData.role);
    res.json({ user: { ...userData, twoFactorEnabled: session.totpEnabled, twoFactorSetupRequired } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get user data' });
  }
});

interface LipilaCollectionResponse {
  referenceId?: string;
  currency: string;
  amount: number;
  accountNumber: string;
  status: string;
  paymentType?: string;
  type?: string;
  identifier?: string;
  externalId?: string;
  message?: string;
  ipAddress?: string;
  cardRedirectionUrl?: string | null;
  createdAt?: string;
}

const mapLipilaStatusToPaymentStatus = (status: string): 'pending' | 'completed' | 'failed' => {
  const normalized = status.toLowerCase();

  if (normalized.includes('success')) return 'completed';
  if (normalized.includes('fail')) return 'failed';

  return 'pending';
};

const getActiveUnexpiredSubscription = async (userId: string) => {
  return prisma.subscription.findFirst({
    where: {
      userId: String(userId),
      status: 'active',
      endDate: { gt: new Date() }
    },
    orderBy: { endDate: 'desc' }
  });
};

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${Number.parseFloat((bytes / k ** i).toFixed(2))} ${sizes[i]}`;
};

const syncMembershipAccessState = async (userId: string) => {
  const now = new Date();
  const activeSubscription = await getActiveUnexpiredSubscription(userId);

  if (activeSubscription) {
    await prisma.user.updateMany({
      where: { id: userId, membershipStatus: { not: 'active' } },
      data: { membershipStatus: 'active' }
    });
    return { activeSubscription };
  }

  await prisma.subscription.updateMany({
    where: {
      userId,
      status: 'active',
      endDate: { lte: now }
    },
    data: { status: 'cancelled' }
  });

  await prisma.document.updateMany({
    where: {
      userId,
      type: 'certificate',
      status: { not: 'expired' },
      expiresAt: { lte: now }
    },
    data: { status: 'expired' }
  });

  const hadSubscription = await prisma.subscription.count({ where: { userId } });
  if (hadSubscription > 0) {
    await prisma.user.updateMany({
      where: { id: userId, membershipStatus: { not: 'expired' } },
      data: { membershipStatus: 'expired' }
    });
  }

  return { activeSubscription: null };
};

const upsertMembershipCertificate = async (userId: string, validUntil: Date) => {
  const member = await prisma.user.findUnique({
    where: { id: userId },
    select: { firstName: true, lastName: true }
  });

  if (!member) return null;

  const fullName = `${member.firstName || ''} ${member.lastName || ''}`.trim() || 'Member';
  const fileSize = 512 * 1024;
  const certificatePayload = {
    userId,
    type: 'certificate',
    name: `${fullName} Membership Certificate`,
    fileName: `certificate_${userId}.pdf`,
    fileSize,
    fileSizeFormatted: formatFileSize(fileSize),
    mimeType: 'application/pdf',
    url: `/uploads/certificates/cert_${userId}.pdf`,
    status: 'verified',
    verifiedAt: new Date(),
    verifiedBy: 'system',
    expiresAt: validUntil
  };

  const existingCertificate = await prisma.document.findFirst({
    where: { userId, type: 'certificate' },
    orderBy: { uploadedAt: 'desc' }
  });

  if (existingCertificate) {
    return prisma.document.update({
      where: { id: existingCertificate.id },
      data: certificatePayload
    });
  }

  return prisma.document.create({
    data: {
      id: uuidv4(),
      uploadedAt: new Date(),
      ...certificatePayload
    }
  });
};

const checkInstitutionUpgradeEligibility = async (userId: string) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, role: true, membershipCategory: true }
  });

  if (!user) {
    return { eligible: false, reason: 'User not found' };
  }

  if (user.role === 'admin') {
    return { eligible: true, reason: 'Admin override' };
  }

  if (user.membershipCategory === 'institutional') {
    return { eligible: true, reason: 'Already institutional member' };
  }

  const app = await prisma.registrationapplication.findFirst({
    where: {
      OR: [{ userId }, { email: user.email }],
      membershipCategory: 'institutional',
      status: 'approved'
    },
    orderBy: { submittedAt: 'desc' },
    include: { documents: true }
  });

  if (!app) {
    return {
      eligible: false,
      reason: 'No approved institutional application found'
    };
  }

  const hasOrganizationProof = app.documents.some(
    (d) => d.type === 'organization_proof' && d.status === 'verified'
  );
  const hasPaymentProof = app.documents.some(
    (d) => d.type === 'payment_proof' && d.status === 'verified'
  );

  if (!hasOrganizationProof || !hasPaymentProof) {
    return {
      eligible: false,
      reason: 'Institutional KYC is incomplete (verified organization proof and payment proof required)'
    };
  }

  return { eligible: true, reason: 'Institutional KYC verified' };
};

type TierAllowedResult =
  | { allowed: true }
  | { allowed: false; status: number; error: string };

const getTierFeeFromDb = async (tier: string): Promise<{ price: number; name: string; currency: string; billingPeriod: string } | null> => {
  const row = await (prisma as any).membershipconfig.findUnique({ where: { tier: tier.toLowerCase() } });
  if (!row || row.isActive === false) return null;
  return { price: Number(row.price), name: row.name, currency: row.currency || 'ZMW', billingPeriod: row.billingPeriod || 'yearly' };
};

const assertTierAllowedForUser = async (userId: string, tier: string, actingAsAdmin = false): Promise<TierAllowedResult> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, membershipCategory: true, registrationStatus: true }
  });

  if (!user) {
    return { allowed: false, status: 404, error: 'User not found' } satisfies TierAllowedResult;
  }

  // Admin overrides are exempt from the rules that stop MEMBERS choosing their own tier.
  if (actingAsAdmin) {
    return { allowed: true } satisfies TierAllowedResult;
  }

  if (user.role === 'admin') {
    return { allowed: true } satisfies TierAllowedResult;
  }

  // Strictly gate based on KYC approval
  if (user.registrationStatus !== 'approved') {
    return { 
      allowed: false, 
      status: 403, 
      error: 'KYC registration not approved. Please wait for administrator approval before subscribing.' 
    } satisfies TierAllowedResult;
  }

  if (user.membershipCategory === 'institutional' && tier !== 'institutional') {
    return {
      allowed: false,
      status: 400,
      error: 'Institutional members can only subscribe to institutional tier'
    } satisfies TierAllowedResult;
  }

  if (user.membershipCategory === 'student' && tier !== 'student') {
    return {
      allowed: false,
      status: 400,
      error: 'Student members can only subscribe to the student tier'
    } satisfies TierAllowedResult;
  }

  if ((user.membershipCategory === 'individual' || !user.membershipCategory) && tier === 'institutional') {
    const eligibility = await checkInstitutionUpgradeEligibility(userId);
    if (!eligibility.eligible) {
      return {
        allowed: false,
        status: 400,
        error: eligibility.reason
      } satisfies TierAllowedResult;
    }
  }

  // Individuals must pay for EXACTLY their assigned tier.
  // Tiers reflect experience and are assigned by MISA; upgrades are admin-only.
  if (
    (user.membershipCategory === 'individual' || !user.membershipCategory) &&
    tier !== 'institutional'
  ) {
    const assigned = await prisma.user.findUnique({
      where: { id: userId },
      select: { membershipTier: true },
    });
    const assignedTier = (assigned?.membershipTier || '').toLowerCase();
    if (!assignedTier) {
      return {
        allowed: false,
        status: 400,
        error: 'No membership tier has been assigned to your account yet. Please contact MISA.',
      } satisfies TierAllowedResult;
    }
    if (assignedTier !== tier.toLowerCase()) {
      return {
        allowed: false,
        status: 403,
        error: `You are assigned the ${assignedTier} tier and can only pay for that tier. Tier changes are handled by MISA administrators.`,
      } satisfies TierAllowedResult;
    }
  }

  return { allowed: true } satisfies TierAllowedResult;
};

const logAction = async (params: {
  action: string;
  category: string;
  userId?: string | null;
  userName: string;
  userEmail: string;
  userRole: string;
  targetId?: string;
  targetType?: string;
  targetName?: string;
  description: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  severity?: string;
}) => {
  try {
    // The actor id is kept as a string, but the FK must reference a real user or be null.
    // System actions (or since-deleted users) get a null userId while the name/email/role
    // still record who acted. This prevents FK (P2003) failures from dropping audit entries.
    let fkUserId: string | null = params.userId || null;
    if (fkUserId) {
      const exists = await prisma.user.findUnique({ where: { id: fkUserId }, select: { id: true } });
      if (!exists) fkUserId = null;
    }
    return await prisma.auditlog.create({
      data: {
        id: uuidv4(),
        ...params,
        userId: fkUserId,
        metadata: (params.metadata || {}) as Prisma.InputJsonValue,
        timestamp: new Date(),
        severity: params.severity || 'info'
      }
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
    return null;
  }
};

const getActiveSubscriptionConflict = async (userId: string, requestedTier?: string) => {
  const activeSubscription = await getActiveUnexpiredSubscription(userId);
  if (!activeSubscription) return null;

  if (!requestedTier || activeSubscription.tier === requestedTier) {
    return activeSubscription;
  }

  // Different tier while active is treated as an upgrade path and allowed.
  return null;
};

const activateSubscription = async (userId: string, tier: string, billingPeriod: string, paymentId: string) => {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new Error('Payment not found');
  if (payment.subscriptionId) return null; // Already activated

  const activeSubscription = await getActiveSubscriptionConflict(userId, tier);
  if (activeSubscription) {
    throw new Error(
      `An active subscription already exists until ${activeSubscription.endDate.toISOString()}`
    );
  }

  const endDate = new Date();
  if (billingPeriod === 'monthly') endDate.setMonth(endDate.getMonth() + 1);
  else endDate.setFullYear(endDate.getFullYear() + 1);

  // One transaction. The PrimePay callback and the status poll can both arrive for the same payment: the payment row
  // is claimed (subscriptionId set only while it is still empty), so exactly one of them creates the membership and the
  // other rolls back without changing anything.
  const ALREADY = 'payment-already-activated';
  let done: { subscription: { id: string; endDate: Date }; memberNumber: string } | null = null;
  try {
    done = await withReceiptRetry(async (tx) => {
      const subscriptionId = uuidv4();
      const subscription = await tx.subscription.create({
        data: { id: subscriptionId, userId: String(userId), tier: String(tier), amount: payment.amount, endDate, updatedAt: new Date(), status: 'active' },
      });
      const claimed = await tx.payment.updateMany({
        where: { id: payment.id, subscriptionId: null },
        data: { subscriptionId, description: `${String(tier).toUpperCase()} Membership - ${billingPeriod} (Mobile Money)` },
      });
      if (claimed.count === 0) throw new Error(ALREADY);
      await tx.subscription.updateMany({
        where: { userId: String(userId), status: 'active', id: { not: subscriptionId } },
        data: { status: 'cancelled' },
      });
      const current = await tx.user.findUnique({ where: { id: String(userId) }, select: { memberNumber: true } });
      const memberNumber = await assignMemberNumberTx(tx, String(userId), current?.memberNumber ?? null);
      await tx.user.update({ where: { id: String(userId) }, data: { membershipTier: String(tier), membershipStatus: 'active' } });
      return { subscription, memberNumber };
    });
  } catch (err) {
    if (err instanceof Error && err.message === ALREADY) return null;
    throw err;
  }
  const subscription = done!.subscription;
  const memberNumberToSet = done!.memberNumber;

  await upsertMembershipCertificate(String(userId), subscription.endDate);

  // Payment receipt / activation email (non-blocking; skipped if SMTP not configured). Sent only after the commit.
  try {
    const m = await prisma.user.findUnique({ where: { id: String(userId) }, select: { email: true, firstName: true, lastName: true } });
    if (m?.email) {
      const e = paymentReceiptEmail(`${m.firstName} ${m.lastName}`, String(tier), payment.amount, memberNumberToSet);
      sendEmail(m.email, e.subject, e.html).catch(() => {});
    }
  } catch { /* non-blocking */ }
  return subscription;
};

const assertPrimePayConfigured = () => {
  if (!PRIMEPAY_API_KEY) {
    throw new Error('PrimePay API key (PRIMEPAY_API_KEY) is not configured');
  }
};

// ─── How members pay (manual / online / both) ────────────────────────────────────────────────────
// Stored in systemconfig. Default is manual. The mode is read from the database on every request, so a switch
// takes effect at once and the rules below are enforced on the server, not only hidden in the interface.
const PAYMENTS_MODE_KEY = 'payments_mode';
const PAYMENT_INSTRUCTIONS_KEY = 'payment_instructions';
const MAX_INSTRUCTIONS_LENGTH = 4000;

// True only when the PrimePay API key AND the callback credentials are present. The values are never exposed.
const primePayConfigured = (): boolean =>
  !!PRIMEPAY_API_KEY && !!PRIMEPAY_CALLBACK_USERNAME && !!PRIMEPAY_CALLBACK_PASSWORD;

const getPaymentsMode = async (): Promise<PaymentMode> => {
  const row = await prisma.systemconfig.findUnique({ where: { key: PAYMENTS_MODE_KEY } });
  return row ? normalisePaymentMode(row.value) : DEFAULT_PAYMENT_MODE;
};

const setSystemConfig = async (key: string, value: string, updatedBy: string | null) => {
  await prisma.systemconfig.upsert({
    where: { key },
    update: { value, updatedBy },
    create: { id: uuidv4(), key, value, updatedAt: new Date(), updatedBy },
  });
};

const ONLINE_DISABLED_MESSAGE = 'Online payments are switched off. Please pay MISA directly using the payment instructions on the Subscription page.';

// PrimePay routes (initiate / status / card): refused with 409 unless the mode allows online payments.
const requirePrimePayMode = async (_req: express.Request, res: express.Response, next: express.NextFunction): Promise<void> => {
  try {
    if (!modeRules(await getPaymentsMode()).primePayAllowed) {
      res.status(409).json({ error: ONLINE_DISABLED_MESSAGE, code: 'ONLINE_PAYMENTS_OFF' });
      return;
    }
    next();
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
};

// ─── Payment accounts (Settings → Payments → Where members pay) ──────────────────────────────────
const readPaymentAccounts = async (): Promise<PaymentAccount[]> =>
  parseAccounts((await prisma.systemconfig.findUnique({ where: { key: PAYMENT_ACCOUNTS_KEY } }))?.value);

// Read, change and write the list under a row lock, so two administrators saving at the same moment cannot overwrite
// each other's change. `change` may throw an ApiError: nothing is written then.
const mutatePaymentAccounts = async <T>(actorId: string, change: (list: PaymentAccount[], tx: Prisma.TransactionClient) => Promise<{ list: PaymentAccount[]; result: T }>): Promise<T> => {
  await prisma.systemconfig.upsert({
    where: { key: PAYMENT_ACCOUNTS_KEY }, update: {},
    create: { id: uuidv4(), key: PAYMENT_ACCOUNTS_KEY, value: '[]', updatedAt: new Date(), updatedBy: actorId },
  });
  return prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<Array<{ value: string }>>`SELECT \`value\` FROM systemconfig WHERE \`key\` = ${PAYMENT_ACCOUNTS_KEY} FOR UPDATE`;
    const { list, result } = await change(parseAccounts(rows[0]?.value), tx);
    await tx.systemconfig.update({ where: { key: PAYMENT_ACCOUNTS_KEY }, data: { value: JSON.stringify(list), updatedBy: actorId } });
    return result;
  });
};

const adminAccountView = (a: PaymentAccount) => ({ ...a, displayLabel: displayLabel(a), logoUrl: toPublic(a).logoUrl });

const auditAccount = (req: express.Request, action: string, description: string, a: PaymentAccount, metadata: Record<string, unknown>, severity = 'warning') => {
  const actor = actorOf(req);
  return logAction({
    action, category: 'system', userId: actor.userId, userName: actor.userName, userEmail: actor.userEmail, userRole: 'admin',
    targetId: a.id, targetType: 'payment_account', targetName: displayLabel(a),
    description: description.slice(0, 1900), ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata, severity,
  });
};

// Users & Members API
// Toggle associate status (admin) — associate members pay half the category fee
app.patch('/api/members/:id/associate', requireAdmin, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = (req as any).user;
    const isAssociate = req.body?.isAssociate === true;
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { isAssociate },
      select: { id: true, isAssociate: true, firstName: true, lastName: true },
    });
    await logAction({
      action: 'member.associate.updated', category: 'member',
      userId: admin?.id || 'system', userName: 'Administrator',
      userEmail: admin?.email || '', userRole: 'admin',
      description: `${updated.firstName} ${updated.lastName} marked ${isAssociate ? 'as associate (50% fee)' : 'as standard member'}`,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info',
    });
    res.json(publicUser(updated));
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Never send password hashes or reset tokens to the browser, even to admins.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const publicUser = (u: any) => {
  if (!u) return u;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  // Never send credentials or security state to a browser: password hash, reset token, session cut-off, 2FA secret and recovery codes.
  const { password, resetToken, resetTokenExpiry, tokenValidAfter, totpSecret, totpRecoveryCodes, ...safe } = u;
  return safe;
};

// Adds currentValidUntil (end date of the member's latest active subscription) to each user.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const withValidity = async (users: any[]) => {
  if (users.length === 0) return users;
  const subs = await prisma.subscription.findMany({
    where: { userId: { in: users.map((u) => u.id) }, status: 'active' },
    orderBy: { endDate: 'desc' },
  });
  const latest = new Map<string, Date>();
  for (const s of subs) if (!latest.has(s.userId)) latest.set(s.userId, s.endDate);
  return users.map((u) => ({ ...publicUser(u), currentValidUntil: latest.get(u.id) ?? null }));
};

// Who counts as a member. Role, account status and membership are separate things:
//  - role 'member' / 'guest' accounts are members (their row IS their membership record);
//  - an administrator or finance account is listed and counted ONLY when it also holds a genuine membership,
//    meaning a member number, a subscription or an approved application linked to the account.
// The member directory, Recent Members and every dashboard statistic share this one definition so the
// numbers on the KPI cards always match the lists they link to.
const memberWhere: Prisma.userWhereInput = {
  OR: [
    { role: { notIn: ['admin', 'finance'] } },
    { memberNumber: { not: null } },
    { subscriptions: { some: {} } },
    { applications: { some: { status: 'approved' } } },
  ],
};

// Directory filters. Each one is optional; with none the directory is the full member list as before.
const buildMemberFilter = (q: Record<string, unknown>): Prisma.userWhereInput => {
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const and: Prisma.userWhereInput[] = [memberWhere];
  const pick = (v: unknown) => { const s = str(v); return s && s !== 'all' ? s : ''; };
  if (pick(q.status)) and.push({ membershipStatus: pick(q.status).toLowerCase() });
  if (pick(q.tier)) and.push({ membershipTier: pick(q.tier) });
  if (pick(q.category)) and.push({ membershipCategory: pick(q.category) });
  if (pick(q.province)) and.push({ province: pick(q.province) });
  if (pick(q.district)) and.push({ district: pick(q.district) });
  const text = str(q.q).slice(0, 80);
  if (text) and.push({ OR: [
    { firstName: { contains: text } }, { lastName: { contains: text } }, { email: { contains: text } },
    { organization: { contains: text } }, { memberNumber: { contains: text } },
  ] });
  return and.length === 1 ? memberWhere : { AND: and };
};
const memberOrder = (sort: unknown): Prisma.userOrderByWithRelationInput[] =>
  sort === 'oldest' ? [{ createdAt: 'asc' }, { id: 'asc' }]
    : sort === 'name' ? [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }]
      : [{ createdAt: 'desc' }, { id: 'desc' }];

app.get('/api/members', requireAdmin, async (req, res) => {
  try {
    const where = buildMemberFilter(req.query as Record<string, unknown>);
    const orderBy = memberOrder(req.query.sort);
    const paging = readPageRequest(req.query as Record<string, unknown>);
    if (paging) {
      // Server-side paging: only one page of rows leaves the database, whatever the size of the directory.
      const total = await prisma.user.count({ where });
      const { skip, pageSize } = clampPage(paging, total);
      const rows = await prisma.user.findMany({ where, orderBy, skip, take: pageSize });
      return res.json(pageResult(await withValidity(rows), total, paging));
    }
    const members = await prisma.user.findMany({ where, orderBy });
    res.json(await withValidity(members));
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

const MEMBER_CREATE_FIELDS = [
  'email', 'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',
  'province', 'district', 'organization', 'jobTitle', 'gender', 'nrcNumber',
  'employmentStatus', 'currentEmployer', 'employerAddress', 'areasOfSpecialization',
  'professionalQualifications', 'supervisorName', 'supervisorPosition', 'supervisorPhone',
  'supervisorEmail', 'emergencyContactName', 'emergencyContactPhone',
  'preferredCommunication', 'avatar', 'membershipCategory', 'isAssociate',
] as const;

app.post('/api/members', requireAdmin, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!body.email || !body.firstName || !body.lastName) {
      return res.status(400).json({ error: 'email, firstName and lastName are required' });
    }
    if (!body.membershipTier || String(body.membershipTier).trim() === '') {
      return res.status(400).json({ error: 'membershipTier is required' });
    }
    // How the membership starts:
    //  - 'awaiting_payment' (default): the account is created and approved, but there is NO membership yet. Finance
    //    records the payment (with the date the money was received) and that starts the membership, issues the member
    //    number and the receipt, exactly like any other member. Administrators never record payments.
    //  - 'complimentary': no fee is charged (e.g. honorary or staff membership). A reason is required and logged.
    const membershipStart = body.membershipStart === 'complimentary' ? 'complimentary' : 'awaiting_payment';
    const complimentaryReason = typeof body.complimentaryReason === 'string' ? body.complimentaryReason.trim().slice(0, 500) : '';
    if (membershipStart === 'complimentary' && complimentaryReason.length < 5) {
      return res.status(400).json({ error: 'Give the reason this membership is free of charge (at least 5 characters).' });
    }

    const data: Record<string, unknown> = { id: uuidv4() };
    for (const key of MEMBER_CREATE_FIELDS) {
      if (body[key] !== undefined && body[key] !== '') data[key] = body[key];
    }
    data.email = String(body.email).toLowerCase().trim();
    data.membershipTier = String(body.membershipTier);
    data.membershipStatus = 'pending';
    data.registrationStatus = 'approved';
    // dateOfBirth: DateTime? column - an empty string from a blank date input breaks
    // Prisma's type coercion (needs null or a real date, never ""). This was the bug.
    if (body.dateOfBirth && String(body.dateOfBirth).trim() !== '') {
      const dob = new Date(String(body.dateOfBirth));
      if (!isNaN(dob.getTime())) data.dateOfBirth = dob;
    }

    // The account and (for a complimentary membership) its subscription and member number are created together.
    const newMember = await withReceiptRetry(async (tx) => {
      const created = await tx.user.create({ data: data as Prisma.userCreateInput });
      if (membershipStart !== 'complimentary') return created;
      const endDate = new Date();
      endDate.setFullYear(endDate.getFullYear() + 1);
      await tx.subscription.create({
        data: {
          id: uuidv4(),
          userId: created.id,
          tier: created.membershipTier,
          amount: 0, // free of charge: there is no payment row, so it never appears in revenue or exports
          endDate,
          updatedAt: new Date(),
          status: 'active'
        }
      });
      await assignMemberNumberTx(tx, created.id, null);
      return tx.user.update({ where: { id: created.id }, data: { membershipStatus: 'active' } });
    });
    
    // Log the action
    await logAction({
      action: 'member.create',
      category: 'member',
      userId: actorOf(req).userId, // Use adminId from request if available, fallback to system
      userName: actorOf(req).userName,
      userEmail: actorOf(req).userEmail,
      userRole: 'admin',
      targetId: newMember.id,
      targetType: 'member',
      targetName: `${newMember.firstName} ${newMember.lastName}`,
      description: `Manually created member ${newMember.firstName} ${newMember.lastName} (${membershipStart === 'complimentary' ? 'complimentary membership' : 'awaiting payment: finance records it'})`,
      metadata: { membershipStart },
      severity: 'info'
    });
    
    // The complimentary subscription was created in the same transaction as the account (above).
    if (membershipStart === 'complimentary') {
      await logAction({
        action: 'subscription.complimentary',
        category: 'subscription',
        userId: actorOf(req).userId,
        userName: actorOf(req).userName,
        userEmail: actorOf(req).userEmail,
        userRole: 'admin',
        targetId: newMember.id,
        targetType: 'member',
        targetName: `${newMember.firstName} ${newMember.lastName}`,
        description: `Complimentary ${newMember.membershipTier} membership for ${newMember.firstName} ${newMember.lastName}. Reason: ${complimentaryReason}`,
        metadata: { reason: complimentaryReason },
        severity: 'info'
      });
    }

    // Admin-added members have no password: email them a link (24h) to set one.
    let inviteSent = false;
    if (!newMember.password) {
      try { await sendSetPasswordInvite(newMember); inviteSent = true; }
      catch (e) { console.error('Invite email failed for new member:', e); }
    }
    res.json({ ...publicUser(newMember), inviteSent });
  } catch (err) {
    // Never write the submitted body to the logs: it holds personal data (NRC, phone, address).
    console.error('POST /api/members failed:', err instanceof Error ? err.message : err);
    // Duplicate email is the common case: this person already has an account (often from
    // self-registering earlier). Give the admin a clear, actionable message instead of a
    // raw database error.
    // P2002 = unique constraint violation. Checking the error shape directly (rather than
    // Prisma.PrismaClientKnownRequestError) since Prisma is imported as a type-only import here.
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return res.status(409).json({ error: 'A member with this email already exists. Check the member directory — they may already have an account.' });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    if (requester?.role !== 'admin' && requester?.id !== req.params.id) {
      return res.status(403).json({ error: 'You can only view your own profile' });
    }
    const member = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!member) return res.status(404).json({ error: 'User not found' });
    const [withSub] = await withValidity([member]);
    res.json(withSub);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Fields a user (or admin) may update on a profile. Anything else in the body is ignored,
// so stray keys (id, createdAt, role, relations) can't make the whole update fail.
const EDITABLE_USER_FIELDS = [
  'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',
  'province', 'district',
  'organization', 'jobTitle', 'gender', 'nrcNumber', 'employmentStatus',
  'currentEmployer', 'employerAddress', 'areasOfSpecialization',
  'professionalQualifications', 'supervisorName', 'supervisorPosition',
  'supervisorPhone', 'supervisorEmail', 'emergencyContactName',
  'emergencyContactPhone', 'preferredCommunication', 'avatar', 'registrationStatus',
] as const;

app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    // Ownership: you may edit your own profile; admins may edit anyone's.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const isAdmin = requester?.role === 'admin';
    if (!isAdmin && requester?.id !== req.params.id) {
      return res.status(403).json({ error: 'You can only update your own profile' });
    }
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    for (const key of EDITABLE_USER_FIELDS) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    // registrationStatus is admin-controlled. A member may only move their own
    // record to 'submitted' (the KYC form does this after creating an application).
    if (!isAdmin) {
      if (data.registrationStatus !== undefined && data.registrationStatus !== 'submitted') {
        delete data.registrationStatus;
      }
    }
    // Admin-only fields: membership state, tier and the associate discount flag.
    // A member must never be able to activate themselves or change their own tier.
    if (isAdmin) {
      for (const key of ['membershipStatus', 'membershipTier', 'membershipCategory', 'isAssociate'] as const) {
        if (body[key] !== undefined) data[key] = body[key];
      }
    }
    // `updatedAt` is maintained by the server, never taken from the client.
    data.updatedAt = new Date();
    if (body.dateOfBirth) data.dateOfBirth = new Date(String(body.dateOfBirth));
    if (Object.keys(data).filter((k) => k !== 'updatedAt').length === 0) {
      return res.status(400).json({ error: 'No editable fields supplied' });
    }
    const before = isAdmin && data.membershipStatus !== undefined
      ? await prisma.user.findUnique({ where: { id: req.params.id }, select: { membershipStatus: true } })
      : null;
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data,
    });
    // An administrator's status change (suspend, reactivate, ...) is recorded with its reason and the admin's
    // identity from the session.
    if (before && before.membershipStatus !== updated.membershipStatus) {
      const reason = typeof body.statusReason === 'string' ? body.statusReason.trim().slice(0, 500) : '';
      const actor = await prisma.user.findUnique({ where: { id: requester.id }, select: { firstName: true, lastName: true, email: true } });
      await logAction({
        action: 'member.status.changed', category: 'member',
        userId: requester.id, userName: actor ? `${actor.firstName} ${actor.lastName}`.trim() : 'Administrator',
        userEmail: actor?.email || '', userRole: 'admin',
        targetId: updated.id, targetType: 'user', targetName: `${updated.firstName} ${updated.lastName}`.trim(),
        description: `Membership status changed from ${before.membershipStatus} to ${updated.membershipStatus}${reason ? `: ${reason}` : ''}`,
        metadata: { from: before.membershipStatus, to: updated.membershipStatus, reason: reason || null },
        ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info',
      });
    }
    res.json(publicUser(updated));
  } catch (err) {
    console.error('PUT /api/members/:id failed:', err);
    res.status(500).json({ error: publicError(err) });
  }
});

app.delete('/api/members/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    // P2003 = foreign key constraint: members with payment/subscription history are
    // protected on purpose (RESTRICT). Tell the admin what to do instead of a raw error.
    if (err && typeof err === 'object' && (err as { code?: string }).code === 'P2003') {
      return res.status(409).json({ error: 'This member has payment or subscription history and cannot be deleted. Use Suspend instead.' });
    }
    res.status(500).json({ error: publicError(err) });
  }
});

// Documents API
const uploadsDir = path.resolve(__dirname, '../../uploads/documents');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const documentStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    // Generated here, never taken from the upload: no path tricks, no odd characters, nothing guessable.
    // The original name is kept only as display text in the database.
    const ext = file.mimetype === 'application/pdf' ? '.pdf' : file.mimetype === 'image/png' ? '.png' : '.jpg';
    cb(null, `${Date.now()}_${crypto.randomBytes(12).toString('hex')}${ext}`);
  },
});
const ALLOWED_UPLOAD_MIME = ['application/pdf', 'image/png', 'image/jpeg'];

const fileLooksLike = (filePath: string, mime: string): boolean => {
  try {
    const fd = fs.openSync(filePath, 'r');
    const head = Buffer.alloc(8);
    fs.readSync(fd, head, 0, 8, 0);
    fs.closeSync(fd);
    if (mime === 'application/pdf') return head.subarray(0, 5).toString('latin1') === '%PDF-';
    if (mime === 'image/png') return head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    if (mime === 'image/jpeg') return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    return false;
  } catch {
    return false;
  }
};
const documentUpload = multer({
  storage: documentStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_UPLOAD_MIME.includes(file.mimetype)) cb(null, true);
    else cb(new Error('INVALID_FILE_TYPE'));
  },
});

app.get('/api/documents', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const { userId } = req.query;
    // Members only ever see their own documents (this used to return EVERY member's documents
    // to any logged-in user when no userId was given).
    const scopedUserId = requester?.role === 'admin' ? (userId ? String(userId) : null) : String(requester?.id);
    // Payment proofs are kept with the payment, not in the KYC document list.
    const where = { ...(scopedUserId ? { userId: scopedUserId } : {}), type: { not: 'payment_proof' } };
    const docs = await prisma.document.findMany({ where, orderBy: { uploadedAt: 'desc' } });
    res.json(docs);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

const handleDocumentUpload = (req: express.Request, res: express.Response, next: express.NextFunction) => {
  documentUpload.single('file')(req, res, (err: unknown) => {
    if (err) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyErr = err as any;
      if (anyErr?.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File too large. Maximum size is 10MB.' });
      }
      if (anyErr?.message === 'INVALID_FILE_TYPE') {
        return res.status(400).json({ error: 'Only PDF, PNG, and JPEG files are allowed.' });
      }
      return res.status(400).json({ error: 'File upload failed. Please try again.' });
    }
    next();
  });
};
app.post('/api/documents/upload', authenticateToken, uploadLimiter, handleDocumentUpload, async (req, res) => {
  const discard = () => { try { if (req.file) fs.unlinkSync(req.file.path); } catch { /* already gone */ } };
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    if (!fileLooksLike(req.file.path, req.file.mimetype)) {
      discard();
      return res.status(400).json({ error: 'That file is not a valid PDF, PNG or JPEG.' });
    }
    const { userId, applicationId, type = 'other', name } = req.body;
    if (!userId) { discard(); return res.status(400).json({ error: 'userId is required' }); }
    // Proofs of payment are created only by POST /api/payments/report, which ties them to a payment.
    if (String(type) === 'payment_proof') { discard(); return res.status(400).json({ error: 'Use the payment form to upload proof of payment.' }); }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const uploader = (req as any).user;
    if (uploader?.role !== 'admin') {
      if (String(userId) !== String(uploader?.id)) {
        discard();
        return res.status(403).json({ error: 'You can only upload documents to your own account' });
      }
      if (applicationId) {
        const own = await prisma.registrationapplication.findFirst({ where: { id: String(applicationId), userId: String(uploader?.id) }, select: { id: true } });
        if (!own) { discard(); return res.status(403).json({ error: 'That application does not belong to you' }); }
      }
    }
    const fileSize = req.file.size;
    const kb = fileSize / 1024;
    const fileSizeFormatted = kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(2)} MB`;
    const doc = await prisma.document.create({
      data: {
        id: uuidv4(),
        userId,
        ...(applicationId ? { applicationId } : {}),
        type: String(type).slice(0, 50),
        name: String(name || req.file.originalname).replace(/[\r\n\0]/g, ' ').slice(0, 200),
        fileName: req.file.filename,
        fileSize,
        fileSizeFormatted,
        mimeType: req.file.mimetype,
        url: `/uploads/documents/${req.file.filename}`,
        status: 'pending',
      }
    });
    res.json(doc);
  } catch (err) {
    discard();
    res.status(500).json({ error: publicError(err) });
  }
});

// Short-lived, single-document access links. A browser cannot attach an Authorization header to <img>, <iframe>
// or download links, and putting the long-lived session token in the URL leaks it into server logs, browser
// history and Referer headers. So the app asks for a link token that works for ONE document and expires in
// 15 minutes. (The ?token= form that carried the full session token has been removed.)
const DOC_LINK_AUDIENCE = 'misa-doc-link';
app.post('/api/documents/links', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids.map(String).slice(0, 50) : [];
    if (ids.length === 0) return res.json({});
    const docs = await prisma.document.findMany({ where: { id: { in: ids } }, select: { id: true, userId: true, type: true } });
    // Finance may open payment proofs only (never ID documents), and only ones attached to a payment.
    const proofIds = requester.role === 'finance'
      ? new Set((await prisma.payment.findMany({ where: { proofDocumentId: { in: docs.filter((d) => d.type === 'payment_proof').map((d) => d.id) } }, select: { proofDocumentId: true } })).map((p) => p.proofDocumentId))
      : new Set<string | null>();
    const links: Record<string, string> = {};
    for (const d of docs) {
      if (requester.role === 'admin' || d.userId === requester.id || (requester.role === 'finance' && proofIds.has(d.id))) {
        links[d.id] = jwt.sign({ purpose: 'doc', docId: d.id }, JWT_SECRET, {
          expiresIn: '15m', issuer: JWT_ISSUER, audience: DOC_LINK_AUDIENCE, subject: requester.id, algorithm: 'HS256',
        });
      }
    }
    res.json(links);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Authenticated document file access: admin OR the document's owner only.
app.get('/api/documents/file/:id', async (req, res) => {
  try {
    const linkToken = typeof req.query.ft === 'string' ? req.query.ft : '';
    const headerToken = (req.headers['authorization'] || '').split(' ')[1];
    let allowed = false;
    if (linkToken) {
      try {
        const p = jwt.verify(linkToken, JWT_SECRET, { issuer: JWT_ISSUER, audience: DOC_LINK_AUDIENCE, algorithms: ['HS256'] }) as jwt.JwtPayload;
        allowed = p.purpose === 'doc' && p.docId === req.params.id;
      } catch {
        return res.status(403).json({ error: 'This link has expired. Please reopen the document.' });
      }
    } else if (headerToken) {
      const who = await verifySession(headerToken);
      if (!who) return res.status(403).json({ error: 'Invalid or expired token' });
      const owner = await prisma.document.findUnique({ where: { id: req.params.id }, select: { userId: true, type: true } });
      const financeProof = who.role === 'finance' && owner?.type === 'payment_proof'
        && !!(await prisma.payment.findFirst({ where: { proofDocumentId: req.params.id }, select: { id: true } }));
      allowed = !!owner && (who.role === 'admin' || owner.userId === who.id || financeProof);
    } else {
      return res.status(401).json({ error: 'Access token required' });
    }
    if (!allowed) return res.status(403).json({ error: 'Not authorized to access this document' });

    const doc = await prisma.document.findUnique({ where: { id: req.params.id } });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const filePath = path.join(uploadsDir, path.basename(doc.fileName));
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: 'File not found on disk' });

    res.setHeader('Content-Type', ALLOWED_UPLOAD_MIME.includes(doc.mimeType || '') ? (doc.mimeType as string) : 'application/octet-stream');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Disposition', 'inline');
    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.delete('/api/documents/:id', authenticateToken, async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({ where: { id: req.params.id } });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    if (requester?.role !== 'admin' && doc.userId !== requester?.id) {
      return res.status(403).json({ error: 'You can only delete your own documents' });
    }
    const filePath = path.join(uploadsDir, path.basename(doc.fileName));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await prisma.document.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/documents/:id/verify', requireAdmin, async (req, res) => {
  try {
    const doc = await prisma.document.findUnique({ where: { id: req.params.id } });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const updated = await prisma.document.update({
      where: { id: req.params.id },
      data: { status: 'verified', verifiedAt: new Date(), verifiedBy: (req as any).user?.id, rejectionReason: null }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});
app.post('/api/documents/:id/reject', requireAdmin, async (req, res) => {
  try {
    const { reason } = req.body;
    const doc = await prisma.document.findUnique({ where: { id: req.params.id } });
    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const updated = await prisma.document.update({
      where: { id: req.params.id },
      data: { status: 'rejected', verifiedAt: new Date(), verifiedBy: (req as any).user?.id, rejectionReason: reason || 'No reason provided' }
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});
app.get('/api/activity/me', authenticateToken, async (req, res) => {
  try {
    const userId = (req as any).user?.id;
    const logs = await prisma.auditlog.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      take: 50
    });
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});
// Documents (KYC IDs, endorsement letters) are NOT served statically — they go through
// the authenticated /api/documents/file/:id route (admin-or-owner). Only certificates
// (the member's own, shareable) remain openly served.
app.use('/uploads/certificates', express.static(path.resolve(__dirname, '../../uploads/certificates'), { index: false, dotfiles: 'deny' }));

// Registration Applications API
app.get('/api/applications', requireAdmin, async (req, res) => {
  try {
    const { status } = req.query;
    // `status` may be one value or a comma separated list (e.g. 'submitted,under_review' = the review queue).
    const statuses = status ? String(status).split(',').map((v) => v.trim()).filter(Boolean) : [];
    const filter: Prisma.registrationapplicationWhereInput = statuses.length === 0 ? {} : statuses.length === 1 ? { status: statuses[0] } : { status: { in: statuses } };
    const text = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 80) : '';
    const where: Prisma.registrationapplicationWhereInput = text
      ? { AND: [filter, { OR: [{ firstName: { contains: text } }, { lastName: { contains: text } }, { email: { contains: text } }, { organization: { contains: text } }] }] }
      : filter;
    // Newest submission first by default; ?sort=oldest gives first-come-first-served (the overview Review Queue).
    const orderBy: Prisma.registrationapplicationOrderByWithRelationInput[] =
      req.query.sort === 'oldest' ? [{ submittedAt: 'asc' }, { id: 'asc' }] : [{ submittedAt: 'desc' }, { id: 'desc' }];
    const paging = readPageRequest(req.query as Record<string, unknown>);
    if (paging) {
      const total = await prisma.registrationapplication.count({ where });
      const { skip, pageSize } = clampPage(paging, total);
      const items = await prisma.registrationapplication.findMany({ where, orderBy, skip, take: pageSize, include: { documents: true } });
      return res.json(pageResult(items, total, paging));
    }
    const apps = await prisma.registrationapplication.findMany({
      where,
      orderBy,
      include: { documents: true }
    });
    res.json(apps);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.get('/api/applications/:id', requireAdmin, async (req, res) => {
  try {
    const appRecord = await prisma.registrationapplication.findUnique({
      where: { id: req.params.id },
      include: { documents: true }
    });
    if (!appRecord) return res.status(404).json({ error: 'Application not found' });
    res.json(appRecord);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Member: fetch their own latest application (for status + admin notes / info requests).
app.get('/api/applications/mine', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const app = await prisma.registrationapplication.findFirst({
      where: { userId: requester?.id },
      orderBy: { submittedAt: 'desc' },
    });
    res.json(app || null);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/applications', authenticateToken, async (req, res) => {
  try {
    // Validate compliance rules
    const { membershipCategory, membershipTier, firstName, lastName, email, jobTitle, currentEmployer, organization, organizationType, ownership, supervisorName, supervisorEmail } = req.body;

    const violations: { code: string; message: string }[] = [];

    // Check individual compliance
    if (membershipCategory === 'individual') {
      // Whole words only (see eligibility.ts): "mp" no longer blocks "Computer Technician" or "Campaign Manager".
      violations.push(...screenIndividualApplicant(jobTitle, currentEmployer));

      // Student membership requires school endorsement
      if (membershipTier === 'student') {
        if (!supervisorName || !supervisorEmail) {
          violations.push({
            code: 'MISSING_SCHOOL_ENDORSEMENT',
            message: 'Student membership requires school or educational institution endorsement.'
          });
        }
      }
    }

    // Check institutional compliance
    if (membershipCategory === 'institutional') {
      const orgNameLower = (organization || '').toLowerCase();
      const ownershipLower = (ownership || '').toLowerCase();

      const restrictedMedia = ['zambia national broadcasting corporation', 'znbc', 'zambia news and information services', 'znis', 'times of zambia', 'state broadcaster'];
      if (restrictedMedia.some(media => orgNameLower.includes(media))) {
        violations.push({
          code: 'STATE_OWNED_MEDIA',
          message: 'State-owned media houses cannot register as institutional members.'
        });
      }

      if (ownershipLower.includes('state') || ownershipLower.includes('government')) {
        violations.push({
          code: 'STATE_OWNERSHIP',
          message: 'State-owned organizations cannot register for institutional membership.'
        });
      }
    }

    if (violations.length > 0) {
      return res.status(400).json({ error: 'Compliance validation failed', violations });
    }

    // The client may not set review/approval fields, and may not apply on someone else's behalf.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    const actorIsAdmin = actor?.role === 'admin';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const appBody: any = { ...req.body };
    for (const k of ['id', 'approvedAt', 'approvedBy', 'rejectedAt', 'rejectedBy', 'reviewedAt', 'reviewedBy',
                     'reviewDate', 'reviewNotes', 'notes', 'rejectionReason', 'paymentDate']) {
      delete appBody[k];
    }
    const applicantId: string = actorIsAdmin && appBody.userId ? String(appBody.userId) : String(actor?.id);
    appBody.userId = applicantId;
    if (!actorIsAdmin) appBody.status = 'submitted';

    // A second submit (double click, two tabs, a retried request) must not create a second application.
    const open = await prisma.registrationapplication.findFirst({
      where: { userId: applicantId, status: { in: ['submitted', 'under_review', 'approved'] } },
      orderBy: { submittedAt: 'desc' },
    });
    if (open) {
      if (open.status === 'approved') return res.status(409).json({ error: 'This membership application has already been approved.' });
      return res.json(open); // idempotent: the application that is already waiting
    }

    // Sync submitted KYC details onto the APPLICANT's user record (for an admin submitting on someone's behalf this
    // used to be the admin's own record) so the profile and the admin's member view show the data immediately.
    const b = req.body as Record<string, any>;
    const userFields: Record<string, any> = {};
    const copy = (k: string, v: any) => { if (v !== undefined && v !== null && v !== '') userFields[k] = v; };
    copy('phone', b.phone);
    copy('gender', b.gender);
    copy('nrcNumber', b.nrcNumber);
    if (b.dateOfBirth) userFields.dateOfBirth = new Date(b.dateOfBirth);
    copy('employmentStatus', b.employmentStatus);
    copy('currentEmployer', b.currentEmployer);
    copy('employerAddress', b.employerAddress);
    copy('jobTitle', b.jobTitle);
    copy('dutyStation', b.dutyStation);
    copy('areasOfSpecialization', b.areasOfSpecialization);
    copy('professionalQualifications', b.professionalQualifications);
    copy('supervisorName', b.supervisorName);
    copy('supervisorPosition', b.supervisorPosition);
    copy('supervisorPhone', b.supervisorPhone);
    copy('supervisorEmail', b.supervisorEmail);
    copy('emergencyContactName', b.emergencyContactName);
    copy('emergencyContactPhone', b.emergencyContactPhone);
    copy('preferredCommunication', b.preferredCommunication);
    copy('province', b.province);
    copy('district', b.district);
    // institutional
    copy('organization', b.organization);
    copy('organizationType', b.organizationType);
    copy('ownership', b.ownership);
    copy('address', b.location || b.postalAddress);
    copy('city', b.location);
    copy('contactPerson', b.contactPerson);
    copy('website', b.website);
    if (userFields.dateOfBirth && isNaN(new Date(userFields.dateOfBirth).getTime())) delete userFields.dateOfBirth;
    // The member's own status moves to "submitted" with the application, so the two can never disagree.
    if (!actorIsAdmin) userFields.registrationStatus = 'submitted';

    // One transaction: the application and the applicant's record change together or not at all.
    // When MISA asked for more information, the corrected submission UPDATES that same application.
    const { newApp, firstSubmission } = await prisma.$transaction(async (tx) => {
      const awaitingInfo = await tx.registrationapplication.findFirst({
        where: { userId: applicantId, status: 'requires_info' },
        orderBy: { submittedAt: 'desc' },
      });
      const priorApplications = await tx.registrationapplication.count({ where: { userId: applicantId } });
      const saved = awaitingInfo
        ? await tx.registrationapplication.update({
            where: { id: awaitingInfo.id },
            data: { ...appBody, status: 'submitted', submittedAt: new Date() },
          })
        : await tx.registrationapplication.create({
            data: { id: uuidv4(), ...appBody },
          });
      if (Object.keys(userFields).length) {
        await tx.user.update({ where: { id: applicantId }, data: userFields });
      }
      return { newApp: saved, firstSubmission: !awaitingInfo && priorApplications === 0 };
    });

    // Administrators who want it are told about every submission and resubmission (My account > E-mail notifications).
    if (!actorIsAdmin) notifyAdminsOfApplication(`${newApp.firstName} ${newApp.lastName}`.trim(), !firstSubmission).catch(() => {});

    // Welcome email on the first submission only, after the commit (non-blocking; skipped if SMTP is not configured).
    if (firstSubmission) {
      try {
        const who = await prisma.user.findUnique({ where: { id: applicantId }, select: { firstName: true, email: true } });
        if (who) { const w = welcomeEmail(who.firstName); sendEmail(who.email, w.subject, w.html).catch(() => {}); }
      } catch { /* never block a submission on email */ }
    }

    await logAction({
      action: 'application.submit',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'application',
      userId: actorOf(req).userId,
      userName: `${firstName} ${lastName}`,
      userEmail: email,
      userRole: 'applicant',
      targetId: newApp.id,
      targetType: 'application',
      targetName: `${firstName} ${lastName} - ${membershipCategory}`,
      description: `New ${membershipCategory} ${membershipTier} membership application submitted`,
      severity: 'info'
    });

    res.json(newApp);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin only: before, any logged-in member could rewrite any application, including its status.
app.put('/api/applications/:id', requireAdmin, async (req, res) => {
  try {
    const updated = await prisma.registrationapplication.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Specific Approvals API
app.post('/api/applications/:id/approve', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const now = new Date();
    const notes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;
    // One transaction: the application, the member account and the link between them change together or not at all.
    // The status guard makes approval happen exactly once: a second click or a second admin gets 409, never a
    // second account or a second membership.
    const { appRecord, memberRecord, newAccount } = await prisma.$transaction(async (tx) => {
      const claimed = await tx.registrationapplication.updateMany({
        where: { id: req.params.id, status: { in: ['submitted', 'under_review'] } },
        data: { status: 'approved', approvedAt: now, approvedBy: actor.userId, ...(notes !== undefined ? { notes } : {}) },
      });
      if (claimed.count === 0) {
        const current = await tx.registrationapplication.findUnique({ where: { id: req.params.id }, select: { status: true } });
        if (!current) throw new ApiError(404, 'Application not found');
        throw new ApiError(409, `This application is ${current.status.replace('_', ' ')} and cannot be approved.`);
      }
      const app = await tx.registrationapplication.findUniqueOrThrow({ where: { id: req.params.id } });
      // The applicant's own account (linked id first, then the same email); paper applications have none yet.
      const existingUser = (app.userId ? await tx.user.findUnique({ where: { id: app.userId } }) : null)
        ?? await tx.user.findUnique({ where: { email: app.email } });

      if (existingUser) {
        const member = await tx.user.update({
          where: { id: existingUser.id },
          data: {
            registrationStatus: 'approved',
            approvalDate: now,
            approvedBy: actor.userId,
            // Update with any richer KYC data from the application
            firstName: app.firstName,
            lastName: app.lastName,
            phone: app.phone ?? existingUser.phone,
            address: app.address ?? existingUser.address,
            city: app.city ?? existingUser.city,
            country: app.country ?? existingUser.country,
            postalCode: app.postalCode ?? existingUser.postalCode,
            organization: app.organization ?? existingUser.organization,
            jobTitle: app.jobTitle ?? existingUser.jobTitle,
            dateOfBirth: app.dateOfBirth ?? existingUser.dateOfBirth,
            membershipTier: app.membershipTier,
            membershipCategory: app.membershipCategory,
            gender: app.gender ?? existingUser.gender,
            nrcNumber: app.nrcNumber ?? existingUser.nrcNumber,
            currentEmployer: app.currentEmployer ?? existingUser.currentEmployer,
            supervisorName: app.supervisorName ?? existingUser.supervisorName,
            supervisorEmail: app.supervisorEmail ?? existingUser.supervisorEmail,
            ownership: app.ownership ?? existingUser.ownership,
            organizationType: app.organizationType ?? existingUser.organizationType,
            contactPerson: app.contactPerson ?? existingUser.contactPerson,
          }
        });
        const linked = app.userId ? app : await tx.registrationapplication.update({ where: { id: app.id }, data: { userId: existingUser.id } });
        return { appRecord: linked, memberRecord: member, newAccount: false };
      }
      // No account yet (e.g. a paper application): create one. It has no password; an invite is emailed below.
      const member = await tx.user.create({
        data: {
          id: uuidv4(),
          email: app.email,
          firstName: app.firstName,
          lastName: app.lastName,
          role: 'member',
          membershipStatus: 'pending',
          membershipTier: app.membershipTier,
          membershipCategory: app.membershipCategory,
          phone: app.phone,
          address: app.address,
          city: app.city,
          country: app.country,
          postalCode: app.postalCode,
          organization: app.organization,
          jobTitle: app.jobTitle,
          dateOfBirth: app.dateOfBirth,
          registrationStatus: 'approved',
          registrationDate: app.submittedAt,
          approvalDate: now,
          approvedBy: actor.userId,
        }
      });
      const linked = await tx.registrationapplication.update({ where: { id: app.id }, data: { userId: member.id } });
      return { appRecord: linked, memberRecord: member, newAccount: true };
    });

    await logAction({
      action: 'member.approve',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'member',
      userId: actor.userId,
      userName: actor.userName,
      userEmail: actor.userEmail,
      userRole: 'admin',
      targetId: memberRecord.id,
      targetType: 'member',
      targetName: `${memberRecord.firstName} ${memberRecord.lastName}`,
      description: `Approved membership application for ${memberRecord.firstName} ${memberRecord.lastName}`,
      metadata: { applicationId: req.params.id },
      severity: 'info'
    });

    // A registration payment finance confirmed before approval was held; approval starts the membership.
    // (Its own transaction; it runs once because approval itself can only happen once.)
    let applied: Awaited<ReturnType<typeof activateHeldRegistrationPayment>> = null;
    try { applied = await activateHeldRegistrationPayment(memberRecord.id, actor.userId); } catch (e) { console.error('Held payment activation failed', e); }

    // E-mails only after everything is saved.
    const active = !!applied && !applied.held;
    const mail = applicationApprovedEmail(`${memberRecord.firstName} ${memberRecord.lastName}`.trim(), { active, memberNumber: applied?.memberNumber ?? null, newAccount });
    sendEmail(memberRecord.email, mail.subject, mail.html).catch(() => {});
    if (newAccount) {
      try { await sendSetPasswordInvite(memberRecord); } catch (e) { console.error('Invite email failed for approved applicant:', e); }
    }

    res.json({ application: appRecord, user: publicUser(memberRecord) });
  } catch (err) {
    sendApiError(res, err);
  }
});

// Admin opens an application to review it: set under_review, sync the user, notify them.
app.post('/api/applications/:id/under-review', requireAdmin, async (req, res) => {
  try {
    // Only a newly submitted application moves to Under Review. Opening one that is already being reviewed (or was
    // decided) changes nothing and sends no second e-mail. Application and member status change together.
    const moved = await prisma.$transaction(async (tx) => {
      const claimed = await tx.registrationapplication.updateMany({
        where: { id: req.params.id, status: 'submitted' },
        data: { status: 'under_review', reviewedAt: new Date() },
      });
      const application = await tx.registrationapplication.findUnique({ where: { id: req.params.id } });
      if (!application) throw new ApiError(404, 'Application not found');
      if (claimed.count > 0 && application.userId) {
        await tx.user.update({ where: { id: application.userId }, data: { registrationStatus: 'under_review' } });
      }
      return { application, changed: claimed.count > 0 };
    });
    if (moved.changed && moved.application.email) {
      const e = applicationUnderReviewEmail(`${moved.application.firstName} ${moved.application.lastName}`);
      sendEmail(moved.application.email, e.subject, e.html).catch(() => {});
    }
    res.json(moved.application);
  } catch (err) {
    sendApiError(res, err);
  }
});

// ─── Admin: remind members who signed up but never submitted their application ──────────────
// Each person is reminded at most once per DRAFT_REMINDER_COOLDOWN_DAYS, in limited batches so a
// free SMTP plan's daily cap is not exceeded. Suspended accounts are skipped.
const DRAFT_REMINDER_COOLDOWN_DAYS = 7;
const draftReminderWhere = (): Prisma.userWhereInput => ({
  role: 'member',
  membershipStatus: { not: 'suspended' },
  OR: [{ registrationStatus: 'draft' }, { registrationStatus: null }],
  AND: [{
    OR: [
      { lastReminderAt: null },
      { lastReminderAt: { lt: new Date(Date.now() - DRAFT_REMINDER_COOLDOWN_DAYS * 24 * 60 * 60 * 1000) } },
    ],
  }],
});

app.get('/api/admin/draft-reminders', requireAdmin, async (_req, res) => {
  try {
    const eligible = await prisma.user.count({ where: draftReminderWhere() });
    res.json({ eligible, emailConfigured: isEmailConfigured(), cooldownDays: DRAFT_REMINDER_COOLDOWN_DAYS });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/admin/draft-reminders', requireAdmin, async (req, res) => {
  try {
    if (!isEmailConfigured()) {
      return res.status(409).json({ error: 'Email is not configured on the server, so reminders cannot be sent yet.' });
    }
    const limit = Math.min(Math.max(parseInt(String(req.body?.limit ?? 100), 10) || 100, 1), 250);
    const where = draftReminderWhere();
    const batch = await prisma.user.findMany({
      where,
      orderBy: { createdAt: 'asc' },
      take: limit,
      select: { id: true, email: true, firstName: true, lastName: true, password: true },
    });

    let sent = 0;
    let failed = 0;
    for (const m of batch) {
      try {
        if (!m.password) {
          // No password yet (account added by an admin): they need a set-password link, not a login link.
          await sendSetPasswordInvite(m);
          sent++;
        } else {
          const e = draftReminderEmail(`${m.firstName} ${m.lastName}`, `${APP_BASE_URL}/login`);
          const r = await sendEmail(m.email, e.subject, e.html);
          if (r.sent) sent++; else { failed++; continue; }
        }
        await prisma.user.update({ where: { id: m.id }, data: { lastReminderAt: new Date() } });
      } catch (e) {
        failed++;
        console.error('Draft reminder failed for', m.email, e);
      }
      await new Promise((r) => setTimeout(r, 250)); // be gentle with the mail server
    }

    const remaining = await prisma.user.count({ where });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    await logAction({
      action: 'draft-reminders.send',
      category: 'admin',
      userId: actor?.id,
      userName: actor?.email || 'admin',
      userEmail: actor?.email || '',
      userRole: 'admin',
      description: `Sent ${sent} draft-application reminder email(s); ${failed} failed; ${remaining} still eligible`,
      severity: 'info',
    });
    res.json({ attempted: batch.length, sent, failed, remaining });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/applications/:id/request-info', requireAdmin, async (req, res) => {
  try {
    const { notes } = req.body as { notes?: string };
    if (!notes || !notes.trim()) return res.status(400).json({ error: 'notes are required' });
    // Application and member status change together; only an application still waiting for a decision qualifies.
    const application = await prisma.$transaction(async (tx) => {
      const claimed = await tx.registrationapplication.updateMany({
        where: { id: req.params.id, status: { in: ['submitted', 'under_review'] } },
        data: { status: 'requires_info', notes: notes.trim() },
      });
      const app = await tx.registrationapplication.findUnique({ where: { id: req.params.id } });
      if (!app) throw new ApiError(404, 'Application not found');
      if (claimed.count === 0) throw new ApiError(409, `This application is ${app.status.replace('_', ' ')}; more information can only be requested while it is waiting for a decision.`);
      if (app.userId) await tx.user.update({ where: { id: app.userId }, data: { registrationStatus: 'requires_info' } });
      return app;
    });
    if (application.userId) {
      const member = await prisma.user.findUnique({ where: { id: application.userId }, select: { email: true, firstName: true, lastName: true } });
      if (member?.email) { const e = infoRequestedEmail(`${member.firstName} ${member.lastName}`, notes.trim()); sendEmail(member.email, e.subject, e.html).catch(() => {}); }
    }
    res.json(application);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/applications/:id/reject', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const reason = typeof req.body?.rejectionReason === 'string' ? req.body.rejectionReason.trim() : '';
    if (!reason) return res.status(400).json({ error: 'A reason is required. It is sent to the applicant.' });
    // Application and member status change together, once (an approved application cannot be rejected here).
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.registrationapplication.updateMany({
        where: { id: req.params.id, status: { in: ['submitted', 'under_review', 'requires_info'] } },
        data: {
          status: 'rejected',
          rejectedAt: new Date(),
          rejectedBy: actor.userId,
          rejectionReason: reason,
          ...(typeof req.body?.notes === 'string' ? { notes: req.body.notes } : {}),
        },
      });
      const app = await tx.registrationapplication.findUnique({ where: { id: req.params.id } });
      if (!app) throw new ApiError(404, 'Application not found');
      if (claimed.count === 0) throw new ApiError(409, `This application is ${app.status.replace('_', ' ')} and cannot be rejected.`);
      // The member's dashboard used to keep showing "under review" after a rejection.
      if (app.userId) await tx.user.update({ where: { id: app.userId }, data: { registrationStatus: 'rejected' } });
      return app;
    });

    await logAction({
      action: 'member.reject',
      category: 'member',
      userId: actor.userId,
      userName: actor.userName,
      userEmail: actor.userEmail,
      userRole: 'admin',
      targetId: req.params.id,
      targetType: 'application',
      targetName: `${updated.firstName} ${updated.lastName}`,
      description: `Rejected membership application for ${updated.firstName} ${updated.lastName}. Reason: ${reason}`,
      metadata: { reason },
      severity: 'warning'
    });

    // The rejection e-mail existed but was never sent.
    const to = updated.userId ? (await prisma.user.findUnique({ where: { id: updated.userId }, select: { email: true } }))?.email || updated.email : updated.email;
    if (to) { const e = applicationRejectedEmail(`${updated.firstName} ${updated.lastName}`.trim(), reason); sendEmail(to, e.subject, e.html).catch(() => {}); }

    res.json(updated);
  } catch (err) {
    sendApiError(res, err);
  }
});

app.post('/api/applications/:id/reactivate', requireAdmin, async (req, res) => {
  try {
    // A rejected application goes back to Under Review; the member's status follows in the same transaction.
    const updated = await prisma.$transaction(async (tx) => {
      const claimed = await tx.registrationapplication.updateMany({
        where: { id: req.params.id, status: 'rejected' },
        data: {
          status: 'under_review',
          rejectionReason: null, // Clear rejection reason
          rejectedAt: null,
          rejectedBy: null,
          reviewedAt: new Date(),
          ...(typeof req.body?.notes === 'string' && req.body.notes.trim() ? { notes: req.body.notes } : {}),
        },
      });
      if (claimed.count === 0) throw new ApiError(400, 'Only rejected applications can be reactivated');
      const app = await tx.registrationapplication.findUniqueOrThrow({ where: { id: req.params.id } });
      if (app.userId) await tx.user.update({ where: { id: app.userId }, data: { registrationStatus: 'under_review' } });
      return app;
    });
    await logAction({
      action: 'member.reactivate', category: 'member',
      userId: actorOf(req).userId, userName: actorOf(req).userName, userEmail: actorOf(req).userEmail, userRole: 'admin',
      targetId: updated.id, targetType: 'application', targetName: `${updated.firstName} ${updated.lastName}`,
      description: `Reopened the rejected application of ${updated.firstName} ${updated.lastName} for review`,
      severity: 'info',
    });
    if (updated.email) {
      const e = applicationUnderReviewEmail(`${updated.firstName} ${updated.lastName}`);
      sendEmail(updated.email, e.subject, e.html).catch(() => {});
    }
    res.json(updated);
  } catch (err) {
    sendApiError(res, err);
  }
});


// Dashboard stats API mapping
app.get('/api/stats', requireAdmin, async (req, res) => {
  try {
    const normalize = (value: string | null | undefined) => (value || '').trim().toLowerCase();
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const yearStart = new Date(now.getFullYear(), 0, 1);

    const [
      totalMembers,
      statusGroups,
      tierGroups,
      categoryGroups,
      provinceGroups,
      applicationStatusGroups,
      newMembersThisMonth,
      paymentsThisYear
    ] = await Promise.all([
      prisma.user.count({ where: memberWhere }),
      prisma.user.groupBy({ by: ['membershipStatus'], _count: { _all: true }, where: memberWhere }),
      prisma.user.groupBy({ by: ['membershipTier'], _count: { _all: true }, where: memberWhere }),
      prisma.user.groupBy({ by: ['membershipCategory'], _count: { _all: true }, where: memberWhere }),
      prisma.user.groupBy({ by: ['province', 'district'], _count: { _all: true }, where: { AND: [memberWhere, { registrationStatus: 'approved' }] } }),
      prisma.registrationapplication.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.user.count({
        where: {
          AND: [memberWhere, { createdAt: { gte: monthStart } }]
        }
      }),
      // Revenue belongs to the month the money was RECEIVED (receivedAt), not the day it was typed in; older online
      // payments without receivedAt fall back to createdAt. Same rule as Payments, its summary and the CSV export.
      prisma.payment.findMany({
        where: { OR: [{ receivedAt: { gte: yearStart } }, { receivedAt: null, createdAt: { gte: yearStart } }] },
        select: { amount: true, status: true, createdAt: true, receivedAt: true }
      })
    ]);

    const sumGroup = <T extends Record<string, unknown>>(
      groups: Array<T & { _count: { _all: number } }>,
      key: keyof T,
      target: string
    ) => groups.reduce((acc, group) => {
      const value = group[key];
      const normalizedValue = typeof value === 'string' ? normalize(value) : '';
      return normalizedValue === target ? acc + group._count._all : acc;
    }, 0);

    const sumGroupsIn = <T extends Record<string, unknown>>(
      groups: Array<T & { _count: { _all: number } }>,
      key: keyof T,
      accepted: string[]
    ) => groups.reduce((acc, group) => {
      const value = group[key];
      const normalizedValue = typeof value === 'string' ? normalize(value) : '';
      return accepted.includes(normalizedValue) ? acc + group._count._all : acc;
    }, 0);

    const byTier = {
      bronze: sumGroup(tierGroups, 'membershipTier', 'bronze'),
      silver: sumGroup(tierGroups, 'membershipTier', 'silver'),
      gold: sumGroup(tierGroups, 'membershipTier', 'gold'),
      student: sumGroup(tierGroups, 'membershipTier', 'student'),
      institutional: sumGroup(tierGroups, 'membershipTier', 'institutional'),
      associate: sumGroup(tierGroups, 'membershipTier', 'associate')
    };

    const byCategory = {
      individual: sumGroup(categoryGroups, 'membershipCategory', 'individual'),
      student: sumGroup(categoryGroups, 'membershipCategory', 'student'),
      institutional: sumGroup(categoryGroups, 'membershipCategory', 'institutional')
    };

    const byStatus = {
      active: sumGroup(statusGroups, 'membershipStatus', 'active'),
      pending: sumGroup(statusGroups, 'membershipStatus', 'pending'),
      inactive: sumGroup(statusGroups, 'membershipStatus', 'inactive'),
      suspended: sumGroup(statusGroups, 'membershipStatus', 'suspended'),
      expired: sumGroup(statusGroups, 'membershipStatus', 'expired')
    };

    // Approved members per province, with a district breakdown inside each.
    // Members without a province appear as 'Not specified' — the backfill queue.
    const provinceMap = new Map<string, { province: string; total: number; districts: { district: string; total: number }[] }>();
    for (const g of provinceGroups) {
      const pKey = g.province || 'Not specified';
      const dKey = g.district || 'Not specified';
      const n = g._count._all;
      const row = provinceMap.get(pKey) || { province: pKey, total: 0, districts: [] };
      row.total += n;
      const existing = row.districts.find((d) => d.district === dKey);
      if (existing) existing.total += n;
      else row.districts.push({ district: dKey, total: n });
      provinceMap.set(pKey, row);
    }
    const byProvince = Array.from(provinceMap.values())
      .map((row) => ({
        ...row,
        districts: row.districts.sort((a, b) => b.total - a.total || a.district.localeCompare(b.district)),
      }))
      .sort((a, b) => {
        if (a.province === 'Not specified') return 1;
        if (b.province === 'Not specified') return -1;
        return b.total - a.total || a.province.localeCompare(b.province);
      });
    const approvedTotal = byProvince.reduce((sum, r) => sum + r.total, 0);

    const pendingApprovals = sumGroupsIn(
      applicationStatusGroups,
      'status',
      ['submitted', 'under_review']
    );

    const completedPaymentsThisYear = paymentsThisYear.filter(
      (payment) => normalize(payment.status) === 'completed'
    );

    const revenueThisYear = completedPaymentsThisYear.reduce(
      (sum, payment) => sum + payment.amount,
      0
    );
    const revenueThisMonth = completedPaymentsThisYear
      .filter((payment) => (payment.receivedAt ?? payment.createdAt) >= monthStart)
      .reduce((sum, payment) => sum + payment.amount, 0);

    const expiringSoonCount = await prisma.subscription.count({
      where: {
        status: 'active',
        endDate: { gte: new Date(), lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) },
      },
    });
    res.json({
      totalMembers,
      activeMembers: byStatus.active,
      pendingMembers: byStatus.pending,
      expiredMembers: byStatus.expired,
      expiringSoon: expiringSoonCount,
      newMembersThisMonth,
      revenueThisMonth,
      revenueThisYear,
      pendingApprovals,
      byStatus,
      byTier,
      byProvince,
      approvedTotal,
      byCategory
    });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.get('/api/analytics/recent-activity', requireAdmin, async (req, res) => {
  try {
    const parsedLimit = Number.parseInt(String(req.query.limit || '10'), 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 200)  // Analytics pages through the last 200 events
      : 10;

    const [recentMembers, recentPayments, recentApplications] = await Promise.all([
      prisma.user.findMany({
        where: { role: { notIn: ['admin', 'finance'] } },
        select: { id: true, firstName: true, lastName: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: limit
      }),
      prisma.payment.findMany({
        select: {
          id: true,
          userId: true,
          amount: true,
          currency: true,
          status: true,
          tier: true,
          paymentMethod: true,
          createdAt: true
        },
        orderBy: { createdAt: 'desc' },
        take: limit
      }),
      prisma.registrationapplication.findMany({
        select: {
          id: true,
          firstName: true,
          lastName: true,
          status: true,
          submittedAt: true,
          reviewedAt: true,
          approvedAt: true,
          rejectedAt: true
        },
        orderBy: { submittedAt: 'desc' },
        take: limit
      })
    ]);

    const normalize = (value: string | null | undefined) => (value || '').trim().toLowerCase();
    const payerIds = Array.from(new Set(recentPayments.map((payment) => payment.userId)));
    const payers = await prisma.user.findMany({
      where: { id: { in: payerIds } },
      select: { id: true, firstName: true, lastName: true }
    });
    const payerNamesById = new Map(
      payers.map((payer) => [payer.id, `${payer.firstName} ${payer.lastName}`.trim()])
    );

    const memberEvents = recentMembers.map((member) => ({
      id: `member-${member.id}-${member.createdAt.toISOString()}`,
      type: 'member_registration',
      title: 'New member registration',
      description: `${member.firstName} ${member.lastName} joined`,
      timestamp: member.createdAt
    }));

    const paymentEvents = recentPayments
      .filter((payment) => {
        const st = normalize(payment.status);
        return st === 'completed' || st === 'failed';
      })
      .map((payment) => {
      const paymentStatus = normalize(payment.status);
      const tierLabel = payment.tier ? `${payment.tier.toUpperCase()} ` : '';
      const payerName = payerNamesById.get(payment.userId) || `Member ${payment.userId}`;
      const paymentMethod = payment.paymentMethod ? ` via ${payment.paymentMethod}` : '';

      const title =
        paymentStatus === 'completed'
          ? 'Payment processed'
          : paymentStatus === 'failed'
            ? 'Payment failed'
            : 'Payment update';

      return {
        id: `payment-${payment.id}-${payment.createdAt.toISOString()}`,
        type: paymentStatus === 'failed' ? 'payment_failed' : 'payment_completed',
        title,
        description: `${tierLabel}payment of ${payment.currency} ${payment.amount.toFixed(2)} from ${payerName}${paymentMethod}`,
        timestamp: payment.createdAt
      };
    });

    const applicationEvents = recentApplications.map((application) => {
      const status = normalize(application.status);
      const fullName = `${application.firstName} ${application.lastName}`.trim();
      const latestTimestamp =
        application.approvedAt ||
        application.rejectedAt ||
        application.reviewedAt ||
        application.submittedAt;

      let title = 'Application submitted';
      let type = 'application_submitted';
      if (status === 'approved' && application.approvedAt) {
        title = 'Application approved';
        type = 'application_approved';
      } else if (status === 'rejected' && application.rejectedAt) {
        title = 'Application rejected';
        type = 'application_rejected';
      } else if (status === 'under_review') {
        title = 'Application under review';
        type = 'application_review';
      }

      return {
        id: `application-${application.id}-${latestTimestamp.toISOString()}`,
        type,
        title,
        description: `${fullName} application is ${status.replace('_', ' ')}`,
        timestamp: latestTimestamp
      };
    });

    const recentActivity = [...memberEvents, ...paymentEvents, ...applicationEvents]
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit)
      .map((event) => ({
        ...event,
        timestamp: event.timestamp.toISOString()
      }));

    res.json(recentActivity);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Overview "Recent Activity": the newest approvals and confirmed payments, merged, newest first.
// Read-only and admin-only. Uses the approval and confirmation timestamps, so the preview reflects what happened
// most recently, not when a row was first created. The preview size never affects KPI totals or any full list.
const ACTIVITY_MEMBER_SELECT = {
  id: true, firstName: true, lastName: true, email: true, avatar: true, role: true,
  membershipStatus: true, registrationStatus: true, membershipTier: true, membershipCategory: true, isAssociate: true, memberNumber: true,
} as const;

app.get('/api/dashboard/recent-activity', requireAdmin, async (req, res) => {
  try {
    const parsed = Number.parseInt(String(req.query.limit || '4'), 10);
    const limit = Number.isFinite(parsed) ? Math.min(Math.max(parsed, 1), 10) : 4;
    const [approvals, confirmedManual, completedOnline] = await Promise.all([
      prisma.registrationapplication.findMany({
        where: { status: 'approved', approvedAt: { not: null }, userId: { not: null }, user: { is: memberWhere } },
        orderBy: [{ approvedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        select: { id: true, approvedAt: true, membershipTier: true, membershipCategory: true, user: { select: ACTIVITY_MEMBER_SELECT } },
      }),
      prisma.payment.findMany({
        where: { status: 'completed', confirmedAt: { not: null } },
        orderBy: [{ confirmedAt: 'desc' }, { id: 'desc' }],
        take: limit,
        select: { id: true, amount: true, currency: true, kind: true, receiptNumber: true, paymentMethod: true, confirmedAt: true, receivedAt: true, createdAt: true, user: { select: ACTIVITY_MEMBER_SELECT } },
      }),
      prisma.payment.findMany({
        where: { status: 'completed', confirmedAt: null },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
        select: { id: true, amount: true, currency: true, kind: true, receiptNumber: true, paymentMethod: true, confirmedAt: true, receivedAt: true, createdAt: true, user: { select: ACTIVITY_MEMBER_SELECT } },
      }),
    ]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const person = (u: any) => (u ? { ...u, role: undefined } : null);
    const items = [
      ...approvals.filter((a) => a.user).map((a) => ({
        id: `approval-${a.id}`,
        type: 'member_approved' as const,
        at: a.approvedAt as Date,
        applicationId: a.id,
        member: person(a.user),
      })),
      ...[...confirmedManual, ...completedOnline].map((p) => ({
        id: `payment-${p.id}`,
        type: 'payment_confirmed' as const,
        at: (p.confirmedAt || p.createdAt) as Date,
        payment: { id: p.id, amount: p.amount, currency: p.currency, kind: p.kind, receiptNumber: p.receiptNumber, paymentMethod: p.paymentMethod, receivedAt: p.receivedAt },
        member: person(p.user),
      })),
    ]
      .sort((a, b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : -1))
      .slice(0, limit)
      .map((e) => ({ ...e, at: e.at.toISOString() }));
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Subscriptions & Payments API
app.get('/api/subscriptions/current', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asker = (req as any).user;
    if (asker?.role !== 'admin' && String(userId) !== String(asker?.id)) {
      return res.status(403).json({ error: 'You can only view your own membership' });
    }

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    let subscription = activeSubscription;
    if (subscription) {
      subscription = await prisma.subscription.findFirst({
        where: { id: subscription.id },
        include: { payments: true }
      });
    }

    res.json(subscription);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin: set/adjust a member's membership validity (expiry date), with required reason.
// Handles offline payments (bank transfer, cheque, cash) — admin manually sets validity.
app.patch('/api/subscriptions/:userId/validity', requireAdmin, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = (req as any).user;
    const { userId } = req.params;
    const { endDate, reason, tier } = req.body as { endDate?: string; reason?: string; tier?: string };

    if (!endDate || !reason || !reason.trim()) {
      return res.status(400).json({ error: 'endDate and reason are required' });
    }
    const newEnd = new Date(endDate);
    if (isNaN(newEnd.getTime())) {
      return res.status(400).json({ error: 'Invalid endDate' });
    }

    const member = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, membershipTier: true, firstName: true, lastName: true } });
    if (!member) return res.status(404).json({ error: 'Member not found' });

    const tierForNew = String(tier || member.membershipTier || '').trim();
    const hasActive = await prisma.subscription.count({ where: { userId, status: 'active' } });
    if (!hasActive && !tierForNew) return res.status(400).json({ error: 'This member has no tier yet. Choose a tier.' });

    // One transaction: the subscription, the member's status and member number change together or not at all.
    const subscription = await withReceiptRetry(async (tx) => {
      const existing = await tx.subscription.findFirst({
        where: { userId, status: 'active' },
        orderBy: { createdAt: 'desc' },
      });
      let sub;
      if (existing) {
        sub = await tx.subscription.update({
          where: { id: existing.id },
          data: { endDate: newEnd, updatedAt: new Date() },
        });
      } else {
        sub = await tx.subscription.create({
          data: {
            id: uuidv4(),
            userId,
            tier: tierForNew,
            amount: 0,
            endDate: newEnd,
            updatedAt: new Date(),
            status: 'active',
          },
        });
        await tx.user.update({ where: { id: userId }, data: { membershipStatus: 'active' } });
      }
      // Permanent MISA member number on activation (idempotent), same rule as the payment path.
      const current = await tx.user.findUnique({ where: { id: userId }, select: { memberNumber: true } });
      await assignMemberNumberTx(tx, userId, current?.memberNumber ?? null);
      return sub;
    });
    await upsertMembershipCertificate(userId, newEnd);

    await logAction({
      action: 'subscription.validity.updated', category: 'member',
      userId: admin?.id || 'system', userName: 'Administrator',
      userEmail: admin?.email || '', userRole: 'admin',
      targetId: userId, targetType: 'member', targetName: `${member.firstName} ${member.lastName}`,
      description: `Validity for ${member.firstName} ${member.lastName} set to ${newEnd.toISOString().slice(0,10)} — reason: ${reason.trim()}`,
      metadata: { reason: reason.trim(), validUntil: newEnd.toISOString() },
      ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info',
    });

    res.json(subscription);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin-only: members activate through the payment flow (/subscriptions/activate-from-payment),
// never by calling this route. Previously any logged-in member could create their own
// active subscription here without paying.
app.post('/api/subscriptions', requireAdmin, async (req, res) => {
  try {
    const { userId, tier, amount, billingPeriod, category } = req.body;
    // This route starts a membership WITHOUT a payment, so it needs a stated reason and shows up under "Manual changes".
    const overrideReason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (overrideReason.length < 5 || overrideReason.length > 500) {
      return res.status(400).json({ error: 'Please give a reason (5 to 500 characters) for this manual change.' });
    }
    // Segregation of duties: administrators approve members; only Finance records money.
    if (req.body?.recordPayment === true) {
      return res.status(403).json({ error: 'Payments are recorded by Finance, not by administrators.' });
    }
    const VALID_CATEGORIES = ['individual', 'student', 'institutional'];
    const newCategory = typeof category === 'string' && VALID_CATEGORIES.includes(category.toLowerCase())
      ? category.toLowerCase() : null;

    // Every call through this route is an admin override.
    const allowed = await assertTierAllowedForUser(String(userId), String(tier), true);
    if (!allowed.allowed) {
      return res.status(allowed.status).json({ error: allowed.error });
    }
    // (No "already active" conflict check for admin overrides: the admin is deliberately
    // replacing the current subscription.)
    const parsedAmount = Number.parseFloat(String(amount));
    if (!Number.isFinite(parsedAmount) || parsedAmount < 0) return res.status(400).json({ error: 'Invalid amount' });

    const endDate = new Date();
    if (billingPeriod === 'monthly') endDate.setMonth(endDate.getMonth() + 1);
    else endDate.setFullYear(endDate.getFullYear() + 1);

    // One transaction: the old subscription is cancelled, the new one created and the member updated together.
    // An administrator's tier change is NOT a payment, and administrators cannot record payments (see above).
    const subscription = await prisma.$transaction(async (tx) => {
      await tx.subscription.updateMany({
        where: { userId, status: 'active' },
        data: { status: 'cancelled' }
      });
      const created = await tx.subscription.create({
        data: {
          id: uuidv4(),
          userId,
          tier,
          amount: parsedAmount,
          endDate,
          updatedAt: new Date(),
          status: 'active'
        }
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          membershipTier: tier,
          membershipStatus: 'active',
          ...(newCategory ? { membershipCategory: newCategory } : {})
        }
      });
      return created;
    });

    await upsertMembershipCertificate(userId, subscription.endDate);

    const userObj = await prisma.user.findUnique({
      where: { id: userId },
      select: { firstName: true, lastName: true, email: true, role: true }
    });

    await logAction({
      action: 'subscription.override',
      category: 'subscription',
      userId: actorOf(req).userId,
      userName: actorOf(req).userName,
      userEmail: actorOf(req).userEmail,
      userRole: 'admin',
      targetId: userId,
      targetType: 'member',
      targetName: userObj ? `${userObj.firstName} ${userObj.lastName}` : 'Unknown',
      description: `Administrator set ${userObj ? `${userObj.firstName} ${userObj.lastName}` : 'a member'} to the ${String(tier).toUpperCase()} tier (${billingPeriod}) without a payment. Reason: ${overrideReason}`,
      metadata: { reason: overrideReason, tier, amount, billingPeriod, subscriptionId: subscription.id },
      severity: 'warning'
    });

    res.json(subscription);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/subscriptions/activate-from-payment', authenticateToken, async (req, res) => {
  try {
    const { userId, tier, billingPeriod, referenceId } = req.body as {
      userId?: string;
      tier?: string;
      billingPeriod?: 'monthly' | 'yearly';
      referenceId?: string;
    };

    if (!userId || !tier || !billingPeriod || !referenceId) {
      return res.status(400).json({ error: 'userId, tier, billingPeriod and referenceId are required' });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const activator = (req as any).user;
    if (activator?.role !== 'admin' && String(userId) !== String(activator?.id)) {
      return res.status(403).json({ error: 'You can only activate your own membership' });
    }

    const allowed = await assertTierAllowedForUser(String(userId), String(tier));
    if (!allowed.allowed) {
      return res.status(allowed.status).json({ error: allowed.error });
    }

    const payment = await prisma.payment.findFirst({
      // Online (PrimePay) payments only: manual payments are confirmed and applied by finance, never by the member.
      where: { userId: String(userId), transactionId: String(referenceId), source: 'online' }
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found for the provided referenceId' });
    }

    if (payment.status !== 'completed') {
      return res.status(400).json({ error: 'Payment is not completed yet' });
    }
    // The tier and period come from the stored payment record, so paying for a cheaper plan and
    // then asking for a dearer one cannot work.
    const paidTier = payment.tier || String(tier);
    const paidPeriod = payment.billingPeriod || String(billingPeriod);

    let subscription = null;
    try {
      subscription = await activateSubscription(
        String(userId),
        paidTier,
        paidPeriod,
        payment.id
      );
    } catch (activationError) {
      const message = String(activationError);
      if (message.includes('active subscription already exists')) {
        const existing = await getActiveUnexpiredSubscription(String(userId));
        return res.status(409).json({
          error: 'Subscription already active',
          activeUntil: existing?.endDate
        });
      }
      throw activationError;
    }

    // activateSubscription returns null when already activated (idempotency guard).
    // Return the existing active subscription so the frontend treats it as success.
    if (!subscription) {
      subscription = await prisma.subscription.findFirst({
        where: { userId: String(userId), status: 'active' },
        orderBy: { createdAt: 'desc' }
      });
    }

    res.json(subscription);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.get('/api/payments/mode', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const [mode, instructionsRow] = await Promise.all([
      getPaymentsMode(),
      prisma.systemconfig.findUnique({ where: { key: PAYMENT_INSTRUCTIONS_KEY } }),
    ]);
    res.json({
      mode,
      rules: modeRules(mode),
      instructions: instructionsRow?.value || '',
      // Only the administrator needs to know whether PrimePay is set up on the server (never the values).
      ...(requester?.role === 'admin' ? { primePayConfigured: primePayConfigured() } : {}),
    });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin only: choose the payment method and edit the payment instructions. Changing the mode needs a reason
// and is written to the audit log. Switching never touches existing payments.
app.put('/api/config/payments', requireAdmin, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    const { mode, instructions, reason } = (req.body || {}) as { mode?: unknown; instructions?: unknown; reason?: unknown };
    if (mode === undefined && instructions === undefined) {
      return res.status(400).json({ error: 'Nothing to change.' });
    }

    let newMode: PaymentMode | null = null;
    if (mode !== undefined) {
      if (typeof mode !== 'string' || !(PAYMENT_MODES as readonly string[]).includes(mode)) {
        return res.status(400).json({ error: 'Payment mode must be manual, online or both.' });
      }
      newMode = mode as PaymentMode;
    }
    if (instructions !== undefined && (typeof instructions !== 'string' || instructions.length > MAX_INSTRUCTIONS_LENGTH)) {
      return res.status(400).json({ error: `Payment instructions must be text of at most ${MAX_INSTRUCTIONS_LENGTH} characters.` });
    }

    const currentMode = await getPaymentsMode();
    const modeChanges = newMode !== null && newMode !== currentMode;
    const cleanReason = typeof reason === 'string' ? reason.trim() : '';
    if (modeChanges) {
      if (cleanReason.length < 5 || cleanReason.length > 500) {
        return res.status(400).json({ error: 'Please give a reason (5 to 500 characters) for changing how members pay.' });
      }
      if (newMode !== 'manual' && !primePayConfigured()) {
        return res.status(409).json({ error: 'PrimePay is not set up on the server (API key and callback credentials). Online payments cannot be switched on yet.', code: 'PRIMEPAY_NOT_CONFIGURED' });
      }
    }

    const account = await prisma.user.findUnique({ where: { id: actor.id }, select: { firstName: true, lastName: true } });
    const actorName = [account?.firstName, account?.lastName].filter(Boolean).join(' ') || 'Administrator';
    const audit = (action: string, description: string, metadata: Record<string, unknown>, severity = 'info') => logAction({
      action, category: 'system', userId: actor.id, userName: actorName, userEmail: actor.email, userRole: 'admin',
      description, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata, severity,
    });

    if (modeChanges && newMode) {
      await setSystemConfig(PAYMENTS_MODE_KEY, newMode, actor.id);
      await audit('config.payments.mode_changed', `Payment method changed from ${currentMode} to ${newMode}. Reason: ${cleanReason}`, { from: currentMode, to: newMode, reason: cleanReason }, 'warning');
    }
    if (typeof instructions === 'string') {
      const previous = await prisma.systemconfig.findUnique({ where: { key: PAYMENT_INSTRUCTIONS_KEY } });
      if ((previous?.value || '') !== instructions) {
        await setSystemConfig(PAYMENT_INSTRUCTIONS_KEY, instructions, actor.id);
        await audit('config.payments.instructions_updated', 'Payment instructions updated', { length: instructions.length });
      }
    }

    const [finalMode, instructionsRow] = await Promise.all([getPaymentsMode(), prisma.systemconfig.findUnique({ where: { key: PAYMENT_INSTRUCTIONS_KEY } })]);
    res.json({ mode: finalMode, rules: modeRules(finalMode), instructions: instructionsRow?.value || '', primePayConfigured: primePayConfigured() });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin: the payment methods members see (bank accounts, mobile-money numbers, logos). Every change is audited with
// the old and new recipient details, because a changed account number decides where members' money goes.
app.get('/api/config/payment-accounts', requireAdmin, async (_req, res) => {
  try { res.json({ accounts: (await readPaymentAccounts()).map(adminAccountView), types: ACCOUNT_TYPES, max: MAX_ACCOUNTS }); }
  catch (err) { res.status(500).json({ error: publicError(err) }); }
});

app.post('/api/config/payment-accounts', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const { value, errors } = validateAccount(req.body);
    if (!value) throw new ApiError(400, errors.join(' '));
    await mutatePaymentAccounts(actor.userId, async (list) => {
      if (list.length >= MAX_ACCOUNTS) throw new ApiError(409, `You can have at most ${MAX_ACCOUNTS} payment methods. Remove one first.`);
      return { list: [...list, value], result: null };
    });
    await auditAccount(req, 'config.payment_account.added', `Payment method added: ${displayLabel(value)} (${value.bankName ? value.bankName + ', ' : ''}${value.accountName}, ${value.accountNumber})${value.enabled ? '' : ' (hidden)'}`, value, { account: value });
    res.status(201).json(adminAccountView(value));
  } catch (err) { sendApiError(res, err); }
});

app.put('/api/config/payment-accounts/order', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const list = await mutatePaymentAccounts(actor.userId, async (current) => {
      const next = reorder(current, req.body?.ids);
      if (!next) throw new ApiError(400, 'The list changed while you were editing. Refresh the page and try again.');
      return { list: next, result: next };
    });
    res.json({ accounts: list.map(adminAccountView) });
  } catch (err) { sendApiError(res, err); }
});

app.put('/api/config/payment-accounts/:id', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const { before, after } = await mutatePaymentAccounts(actor.userId, async (list) => {
      const i = list.findIndex((a) => a.id === req.params.id);
      if (i < 0) throw new ApiError(404, 'That payment method no longer exists. Refresh the page.');
      const { value, errors } = validateAccount(req.body, list[i]);
      if (!value) throw new ApiError(400, errors.join(' '));
      const next = [...list]; next[i] = value;
      return { list: next, result: { before: list[i], after: value } };
    });
    const fields = (['type', 'enabled', 'label', 'bankName', 'branch', 'accountName', 'accountNumber', 'note'] as const).filter((k) => before[k] !== after[k]);
    if (fields.length) {
      const onlyToggle = fields.length === 1 && fields[0] === 'enabled';
      await auditAccount(req,
        onlyToggle ? (after.enabled ? 'config.payment_account.enabled' : 'config.payment_account.disabled') : 'config.payment_account.updated',
        onlyToggle ? `Payment method ${after.enabled ? 'shown to' : 'hidden from'} members: ${displayLabel(after)}`
          : `Payment method changed: ${displayLabel(after)}: ${fields.map((k) => `${k} ${JSON.stringify(before[k])} → ${JSON.stringify(after[k])}`).join('; ')}`,
        after, { changed: fields, before: Object.fromEntries(fields.map((k) => [k, before[k]])), after: Object.fromEntries(fields.map((k) => [k, after[k]])) });
    }
    res.json(adminAccountView(after));
  } catch (err) { sendApiError(res, err); }
});

app.delete('/api/config/payment-accounts/:id', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const removed = await mutatePaymentAccounts(actor.userId, async (list, tx) => {
      const a = list.find((x) => x.id === req.params.id);
      if (!a) throw new ApiError(404, 'That payment method no longer exists. Refresh the page.');
      await tx.systemconfig.deleteMany({ where: { key: logoKey(a.id) } });
      return { list: list.filter((x) => x.id !== a.id), result: a };
    });
    await auditAccount(req, 'config.payment_account.removed', `Payment method removed: ${displayLabel(removed)} (${removed.accountName}, ${removed.accountNumber})`, removed, { account: removed });
    res.json({ ok: true });
  } catch (err) { sendApiError(res, err); }
});

// Logo: a small PNG/JPEG/WebP data URL (the browser resizes it first). Stored in its own row; the account's
// logoVersion changes so members' browsers load the new picture.
app.put('/api/config/payment-accounts/:id/logo', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const logo = parseLogo(req.body?.dataUrl);
    if (logo.error) throw new ApiError(400, logo.error);
    const updated = await mutatePaymentAccounts(actor.userId, async (list, tx) => {
      const i = list.findIndex((a) => a.id === req.params.id);
      if (i < 0) throw new ApiError(404, 'That payment method no longer exists. Refresh the page.');
      await tx.systemconfig.upsert({
        where: { key: logoKey(list[i].id) },
        update: { value: String(req.body.dataUrl), updatedBy: actor.userId },
        create: { id: uuidv4(), key: logoKey(list[i].id), value: String(req.body.dataUrl), updatedAt: new Date(), updatedBy: actor.userId },
      });
      const next = [...list]; next[i] = { ...list[i], logoVersion: crypto.createHash('sha256').update(logo.bytes!).digest('hex').slice(0, 12), updatedAt: new Date().toISOString() };
      return { list: next, result: next[i] };
    });
    await auditAccount(req, 'config.payment_account.logo', `Logo changed for ${displayLabel(updated)}`, updated, { bytes: logo.bytes!.length, type: logo.mime }, 'info');
    res.json(adminAccountView(updated));
  } catch (err) { sendApiError(res, err); }
});

app.delete('/api/config/payment-accounts/:id/logo', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    const updated = await mutatePaymentAccounts(actor.userId, async (list, tx) => {
      const i = list.findIndex((a) => a.id === req.params.id);
      if (i < 0) throw new ApiError(404, 'That payment method no longer exists. Refresh the page.');
      await tx.systemconfig.deleteMany({ where: { key: logoKey(list[i].id) } });
      const next = [...list]; next[i] = { ...list[i], logoVersion: null, updatedAt: new Date().toISOString() };
      return { list: next, result: next[i] };
    });
    await auditAccount(req, 'config.payment_account.logo', `Logo removed for ${displayLabel(updated)}`, updated, {}, 'info');
    res.json(adminAccountView(updated));
  } catch (err) { sendApiError(res, err); }
});

// Members (and staff): the payment methods that are switched on, in the administrator's order. Never the hidden ones.
app.get('/api/payments/accounts', authenticateToken, async (_req, res) => {
  try { res.json((await readPaymentAccounts()).filter((a) => a.enabled).map(toPublic)); }
  catch (err) { res.status(500).json({ error: publicError(err) }); }
});

// Logo images. Public on purpose (an <img> cannot send the sign-in token, and a bank's logo is not secret); only
// logos of methods that are switched on are served, and only as the stored image type.
app.get('/api/payments/accounts/:id/logo', async (req, res) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) return res.status(404).end();
    const account = (await readPaymentAccounts()).find((a) => a.id === req.params.id && a.enabled);
    if (!account?.logoVersion) return res.status(404).end();
    const row = await prisma.systemconfig.findUnique({ where: { key: logoKey(account.id) } });
    const logo = parseLogo(row?.value);
    if (!logo.bytes) return res.status(404).end();
    res.setHeader('Content-Type', logo.mime!);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.end(logo.bytes);
  } catch {
    res.status(404).end();
  }
});

// ─── Manual payments: record, confirm, reject, cancel ────────────────────────────────────────────
// Segregation of duties: FINANCE records and confirms money; ADMINS read everything and may cancel with a reason.
// Everything below is enforced here on the server. The actor always comes from the verified token.
const sendApiError = (res: express.Response, err: unknown) => {
  if (err instanceof ApiError) return res.status(err.status).json({ error: err.message, ...(err.code ? { code: err.code } : {}) });
  return res.status(500).json({ error: publicError(err) });
};
const uniqueTarget = (err: unknown): string | null => {
  if (err && typeof err === 'object' && (err as { code?: string }).code === 'P2002') {
    return String((err as { meta?: { target?: unknown } }).meta?.target ?? '');
  }
  return null;
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  bank_transfer: 'Bank transfer', mobile_money: 'Mobile money', cash: 'Cash at the office', cheque: 'Cheque', other: 'Other',
};

// The fee due for a member comes from the server's own configuration, never from the browser.
const feeDueForUser = async (u: { membershipTier: string | null; isAssociate: boolean | null }): Promise<number | null> => {
  if (!u.membershipTier) return null;
  const cfg = await getTierFeeFromDb(u.membershipTier);
  return cfg ? feeDue(cfg.price, !!u.isAssociate) : null;
};

// Run a transaction, retrying when two receipts or two member numbers were issued at the same moment (both are
// unique). The whole transaction is rolled back and run again, so nothing is half-written.
const withReceiptRetry = async <T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await prisma.$transaction(work);
    } catch (err) {
      const target = uniqueTarget(err);
      if (target && /receipt|memberNumber/i.test(target) && attempt < 3) continue;
      throw err;
    }
  }
};

const actorDisplayName = async (id: string, fallback: string): Promise<string> => {
  const u = await prisma.user.findUnique({ where: { id }, select: { firstName: true, lastName: true } });
  return [u?.firstName, u?.lastName].filter(Boolean).join(' ') || fallback;
};

const auditPayment = async (req: express.Request, action: string, description: string, target: { id: string; name: string } | null, metadata: Record<string, unknown>, severity = 'info') => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const actor = (req as any).user;
  await logAction({
    action, category: 'payment', userId: actor.id, userName: await actorDisplayName(actor.id, actor.email), userEmail: actor.email, userRole: actor.role,
    targetId: target?.id, targetType: target ? 'payment' : undefined, targetName: target?.name, description, ipAddress: req.ip, userAgent: req.headers['user-agent'], metadata, severity,
  });
};

const activateMembershipCertificate = async (userId: string, endDate: Date | null) => {
  if (!endDate) return;
  try { await upsertMembershipCertificate(userId, endDate); } catch (e) { console.error('Certificate update failed after payment', e); }
};

// When an administrator approves an application, a registration payment that finance already confirmed (and held)
// starts the membership at once.
const activateHeldRegistrationPayment = async (userId: string, actorId: string) => {
  const held = await prisma.payment.findFirst({ where: { userId, source: 'manual', kind: 'registration', status: 'completed', subscriptionId: null }, orderBy: { createdAt: 'asc' } });
  if (!held) return null;
  const applied = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user || user.registrationStatus !== 'approved') return null;
    return applyPaymentToMembership(tx, { id: held.id, amount: held.amount, receivedAt: held.receivedAt ?? held.createdAt }, user);
  });
  if (applied && !applied.held) {
    await activateMembershipCertificate(userId, applied.endDate);
    await logAction({
      action: 'payment.membership_started', category: 'payment', userId: actorId, userName: 'Administrator', userEmail: '', userRole: 'admin',
      targetId: held.id, targetType: 'payment', targetName: held.receiptNumber || held.id,
      description: `Membership started when the application was approved (payment ${held.receiptNumber || held.id} was already confirmed)`,
      metadata: { paymentId: held.id }, severity: 'info',
    });
  }
  return applied;
};

const csvCell = (v: unknown): string => {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formulas typed into a field must not run
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const buildPaymentFilter = (q: Record<string, unknown>): Prisma.paymentWhereInput => {
  const and: Prisma.paymentWhereInput[] = [];
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  if (str(q.status)) and.push({ status: str(q.status) });
  if (str(q.source) === 'online' || str(q.source) === 'manual') and.push({ source: str(q.source) });
  if (str(q.kind) === 'registration' || str(q.kind) === 'renewal') and.push({ kind: str(q.kind) });
  if (str(q.userId)) and.push({ userId: str(q.userId) });
  const from = new Date(str(q.from)); const to = new Date(str(q.to));
  if (str(q.from) && !isNaN(from.getTime())) and.push({ OR: [{ receivedAt: { gte: from } }, { receivedAt: null, createdAt: { gte: from } }] });
  if (str(q.to) && !isNaN(to.getTime())) { to.setUTCHours(23, 59, 59, 999); and.push({ OR: [{ receivedAt: { lte: to } }, { receivedAt: null, createdAt: { lte: to } }] }); }
  const text = str(q.q).slice(0, 80);
  if (text) and.push({ OR: [
    { reference: { contains: text } }, { receiptNumber: { contains: text } }, { transactionId: { contains: text } }, { payerName: { contains: text } },
    { user: { OR: [{ firstName: { contains: text } }, { lastName: { contains: text } }, { email: { contains: text } }, { memberNumber: { contains: text } }] } },
  ] });
  return and.length ? { AND: and } : {};
};

const PAYMENT_LIST_LIMIT = 1000;

app.get('/api/payments', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const isStaffReq = requester?.role === 'admin' || requester?.role === 'finance';
    if (!isStaffReq && String(req.query.userId || '') !== String(requester?.id)) {
      return res.status(403).json({ error: 'You can only view your own payments' });
    }
    if (requester?.role === 'admin' && !adminNetworkAllowed(req)) {
      return res.status(403).json({ error: 'Admin access is not allowed from this network.' });
    }
    // Non-staff are pinned to their own id whatever else is sent.
    const filter = buildPaymentFilter(isStaffReq ? req.query : { ...req.query, userId: requester.id });
    // ?page= switches to server-side paging ({ items, total, ... }); without it the old capped array is returned.
    const paging = isStaffReq ? readPageRequest(req.query as Record<string, unknown>) : null;
    const total = paging ? await prisma.payment.count({ where: filter }) : 0;
    const window = paging ? clampPage(paging, total) : null;
    const payments = await prisma.payment.findMany({
      where: filter,
      orderBy: req.query.sort === 'oldest' ? [{ createdAt: 'asc' }, { id: 'asc' }] : [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: window ? window.skip : undefined,
      take: window ? window.pageSize : PAYMENT_LIST_LIMIT,
      include: { user: { select: { firstName: true, lastName: true, email: true, memberNumber: true } } },
    });
    if (!isStaffReq) {
      // Members see their own payments, without internal fields (who recorded it, notes, normalised keys, cancel reasons).
      return res.json(payments.map((p) => ({
        id: p.id, userId: p.userId, amount: p.amount, currency: p.currency, status: p.status, paymentMethod: p.paymentMethod,
        methodDetail: p.methodDetail, source: p.source, kind: p.kind, reference: p.reference, transactionId: p.transactionId,
        receivedAt: p.receivedAt, reportedAt: p.reportedAt, createdAt: p.createdAt, receiptNumber: p.receiptNumber,
        rejectedReason: p.rejectedReason, description: p.description, tier: p.tier, billingPeriod: p.billingPeriod, subscriptionId: p.subscriptionId,
        confirmedAt: p.confirmedAt, rejectedAt: p.rejectedAt,
      })));
    }
    // Staff also see who recorded, confirmed or cancelled each payment.
    const ids = [...new Set(payments.flatMap((p) => [p.recordedById, p.confirmedById, p.rejectedById, p.cancelledById]).filter((v): v is string => !!v))];
    const people = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } }) : [];
    const nameById = new Map(people.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()]));
    const proofIds = payments.map((p) => p.proofDocumentId).filter((v): v is string => !!v);
    const proofDocs = proofIds.length ? await prisma.document.findMany({ where: { id: { in: proofIds } }, select: { id: true, mimeType: true } }) : [];
    const mimeById = new Map(proofDocs.map((d) => [d.id, d.mimeType]));
    const staffRows = payments.map((p) => ({
      ...p,
      proofMimeType: p.proofDocumentId ? mimeById.get(p.proofDocumentId) || null : null,
      recordedByName: p.recordedById ? nameById.get(p.recordedById) || null : null,
      confirmedByName: p.confirmedById ? nameById.get(p.confirmedById) || null : null,
      rejectedByName: p.rejectedById ? nameById.get(p.rejectedById) || null : null,
      cancelledByName: p.cancelledById ? nameById.get(p.cancelledById) || null : null,
    }));
    res.json(paging ? pageResult(staffRows, total, paging) : staffRows);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Top cards for the Payments tab: money received this month and how many reported payments wait for finance.
app.get('/api/payments/summary', requireStaff, async (_req, res) => {
  try {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const [month, waiting, completed] = await Promise.all([
      prisma.payment.aggregate({ _sum: { amount: true }, _count: { _all: true }, where: { status: 'completed', OR: [{ receivedAt: { gte: monthStart } }, { receivedAt: null, createdAt: { gte: monthStart } }] } }),
      prisma.payment.count({ where: { status: 'reported', source: 'manual' } }),
      prisma.payment.aggregate({ _sum: { amount: true }, _count: { _all: true }, where: { status: 'completed' } }),
    ]);
    res.json({ monthTotal: month._sum.amount || 0, monthCount: month._count._all, waiting, totalReceived: completed._sum.amount || 0, totalCount: completed._count._all });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Finance only: find a member to record a payment for. Deliberately limited fields: no phone, address, NRC or documents.
app.get('/api/payments/member-search', requireFinance, async (req, res) => {
  try {
    const q = String(req.query.q || '').trim().slice(0, 80);
    if (q.length < 2) return res.json([]);
    // A first-time member's payment reference is MISA- plus the start of their account id (see paymentReferenceFor).
    const idPrefix = idPrefixFromReference(q);
    const users = await prisma.user.findMany({
      where: { AND: [memberWhere, idPrefix ? { id: { startsWith: idPrefix } } : { OR: [{ firstName: { contains: q } }, { lastName: { contains: q } }, { email: { contains: q } }, { memberNumber: { contains: q } }] }] },
      select: { id: true, firstName: true, lastName: true, email: true, memberNumber: true, membershipCategory: true, membershipTier: true, membershipStatus: true, registrationStatus: true, isAssociate: true, _count: { select: { subscriptions: true } } },
      orderBy: { lastName: 'asc' },
      take: 10,
    });
    const rows = await Promise.all(users.map(async (u) => ({
      id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email, memberNumber: u.memberNumber,
      membershipCategory: u.membershipCategory, membershipTier: u.membershipTier, membershipStatus: u.membershipStatus,
      isAssociate: !!u.isAssociate,
      applicationApproved: u.registrationStatus === 'approved',
      amountDue: await feeDueForUser(u),
      suggestedKind: u._count.subscriptions > 0 ? 'renewal' : 'registration',
    })));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// ── Member side: what do I owe, and "I've paid" with proof of payment ───────────────────────────────
const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: { error: 'Too many payment reports. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const MEMBER_REPORT_METHODS = ['bank_transfer', 'mobile_money', 'cheque', 'other'];
const MAX_OPEN_REPORTS = 3;

const sendPaymentEmail = (to: string, e: { subject: string; html: string }) => { sendEmail(to, e.subject, e.html).catch(() => {}); };

// Finance is told by email when a member reports a payment (and sees the badge and the queue). At most one email per
// finance person every two minutes, so a burst of reports cannot flood an inbox; the email says how many are waiting.
const financeNotifiedAt = new Map<string, number>();
const notifyAdminsOfApplication = async (applicantName: string, resubmitted: boolean) => {
  const admins = await prisma.user.findMany({ where: { role: 'admin' }, select: { id: true, firstName: true, email: true } });
  const waiting = await prisma.registrationapplication.count({ where: { status: { in: ['submitted', 'under_review'] } } });
  for (const a of admins) {
    if (!(await getNotifySettings(a.id)).applicationSubmitted) continue;
    const e = adminApplicationSubmittedEmail(a.firstName, applicantName, resubmitted, waiting);
    sendEmail(a.email, e.subject, e.html).catch(() => {});
  }
};

const notifyFinanceOfReport = async (memberName: string, amount: number, reference: string) => {
  try {
    const staff = await prisma.user.findMany({ where: { role: 'finance', membershipStatus: 'active' }, select: { id: true, firstName: true, lastName: true, email: true } });
    if (staff.length === 0) return;
    const waiting = await prisma.payment.count({ where: { status: 'reported', source: 'manual' } });
    const now = Date.now();
    for (const f of staff) {
      if (!(await getNotifySettings(f.id)).paymentReported) continue; // turned off in My account
      if (now - (financeNotifiedAt.get(f.id) || 0) < 2 * 60 * 1000) continue;
      financeNotifiedAt.set(f.id, now);
      sendPaymentEmail(f.email, financePaymentReportedEmail(`${f.firstName} ${f.lastName}`.trim(), memberName, amount, reference, waiting));
    }
  } catch (e) {
    console.error('Finance notification failed', e);
  }
};

// The member's own fee, computed on the server (the form shows it; it is never taken from the browser).
// End date of the member's latest membership (active or expired; cancelled ones were replaced). null = none yet.
const latestMembershipEnd = async (userId: string): Promise<Date | null> => {
  const latest = await prisma.subscription.findFirst({
    where: { userId, status: { in: ['active', 'expired'] } },
    orderBy: { endDate: 'desc' },
    select: { endDate: true },
  });
  return latest?.endDate ?? null;
};

app.get('/api/payments/due', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    if (requester.role === 'admin' || requester.role === 'finance') return res.status(403).json({ error: 'Not available for staff accounts.' });
    const u = await prisma.user.findUnique({ where: { id: requester.id }, include: { _count: { select: { subscriptions: true } } } });
    if (!u) return res.status(404).json({ error: 'Account not found' });
    const open = await prisma.payment.count({ where: { userId: u.id, status: 'reported' } });
    const isRenewal = u._count.subscriptions > 0;
    const org = await getOrgSettings();
    const now = new Date();
    const w = renewalWindow(await latestMembershipEnd(u.id), now, org.renewalWindowDays);
    const recent = await prisma.payment.findMany({
      where: { userId: u.id, status: { in: ['reported', 'completed', 'rejected'] } },
      orderBy: { createdAt: 'desc' }, take: 20,
      select: { id: true, status: true, createdAt: true, confirmedAt: true, rejectedAt: true },
    });
    const pay = paymentStateFrom(recent, now);
    const membershipState = membershipStateFrom(w);
    // What the end date will be once a payment made today is confirmed (same rules as confirming):
    // renewing early extends from the current end date; after it has ended, from the payment date; first time, a year from payment.
    const proposedEndDate = membershipState === 'new' ? addOneYear(now) : renewalEndDate(w.endDate, now);
    res.json({
      membershipState,
      paymentState: pay.state,
      paymentStateId: pay.paymentId,
      paymentReference: paymentReferenceFor(u),
      proposedEndDate: proposedEndDate.toISOString(),
      applicationApproved: u.registrationStatus === 'approved',
      amountDue: await feeDueForUser(u),
      kind: isRenewal ? 'renewal' : 'registration',
      isAssociate: !!u.isAssociate,
      membershipTier: u.membershipTier,
      memberNumber: u.memberNumber,
      // A renewal can be reported only from RENEWAL_WINDOW_DAYS before the end date (or after it has ended).
      canReport: (u.registrationStatus === 'approved' || isRenewal) && (!isRenewal || w.open),
      openReports: open,
      maxOpenReports: MAX_OPEN_REPORTS,
      membershipEndDate: w.endDate ? w.endDate.toISOString() : null,
      renewalOpensAt: w.opensAt ? w.opensAt.toISOString() : null,
      renewalOpen: !isRenewal || w.open,
      membershipExpired: w.expired,
      daysLeft: w.daysLeft,
      renewalWindowDays: org.renewalWindowDays,
    });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// A member says "I've paid". Proof of payment is REQUIRED: a screenshot, photo or PDF, stored with the same checks as
// documents (type, size, file signature, generated name, short-lived links). Nothing is activated here: finance confirms.
app.post('/api/payments/report', authenticateToken, reportLimiter, handleDocumentUpload, async (req, res) => {
  const discard = () => { try { if (req.file) fs.unlinkSync(req.file.path); } catch { /* already gone */ } };
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    if (requester.role === 'admin' || requester.role === 'finance') { discard(); throw new ApiError(403, 'Staff accounts do not report payments.'); }
    if (!modeRules(await getPaymentsMode()).memberReportAllowed) {
      discard();
      throw new ApiError(409, 'Reporting a payment is switched off. Please pay online instead.', 'MANUAL_REPORTS_OFF');
    }
    if (!req.file) throw new ApiError(400, 'Proof of payment is required. Please upload a screenshot, photo or PDF.');
    if (!fileLooksLike(req.file.path, req.file.mimetype)) { discard(); throw new ApiError(400, 'That file is not a valid PDF, PNG or JPEG.'); }

    const b = (req.body || {}) as Record<string, unknown>;
    const amount = Number(b.amount);
    const receivedAt = new Date(String(b.receivedAt || ''));
    // The member picks one of the payment methods MISA set up; the method and bank/network are taken from that
    // stored account (never typed by the member). Without configured methods the generic list still works.
    const accounts = (await readPaymentAccounts()).filter((a) => a.enabled);
    let account: PaymentAccount | undefined;
    if (accounts.length > 0) {
      account = accounts.find((a) => a.id === String(b.accountId || ''));
      if (!account) { discard(); throw new ApiError(400, 'Choose which of MISA\'s payment methods you used.'); }
    }
    const methodKey = account ? ACCOUNT_TYPES[account.type].method : String(b.method);
    const methodLabel = MEMBER_REPORT_METHODS.includes(methodKey) ? PAYMENT_METHOD_LABELS[methodKey] : undefined;
    const key = referenceKey(b.reference);
    const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
    const methodDetail = account ? methodDetailFor(account) : text(b.methodDetail, 80);
    const amountReason = text(b.amountReason, 500);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) { discard(); throw new ApiError(400, 'Enter the amount you paid.'); }
    if (isNaN(receivedAt.getTime()) || receivedAt.getTime() > Date.now() + 24 * 3600 * 1000 || receivedAt.getTime() < Date.now() - 2 * 365 * 24 * 3600 * 1000) {
      discard(); throw new ApiError(400, 'Enter the date you paid (not in the future, and within the last 2 years).');
    }
    if (!methodLabel) { discard(); throw new ApiError(400, 'Choose how you paid.'); }
    if (!key) { discard(); throw new ApiError(400, 'Enter the payment reference (at least 3 characters), exactly as it appears on your proof.'); }

    const user = await prisma.user.findUnique({ where: { id: requester.id }, include: { _count: { select: { subscriptions: true } } } });
    if (!user) { discard(); throw new ApiError(404, 'Account not found'); }
    const isRenewal = user._count.subscriptions > 0;
    if (!isRenewal && user.registrationStatus !== 'approved') { discard(); throw new ApiError(409, 'You can pay once your application has been approved.'); }
    if (isRenewal) {
      const w = renewalWindow(await latestMembershipEnd(user.id), new Date(), (await getOrgSettings()).renewalWindowDays);
      if (!w.open && w.opensAt) {
        discard();
        throw new ApiError(409, `Your membership runs until ${w.endDate!.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. Renewal opens on ${w.opensAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`, 'RENEWAL_NOT_OPEN');
      }
    }
    if (await prisma.payment.count({ where: { userId: user.id, status: 'reported' } }) >= MAX_OPEN_REPORTS) {
      discard(); throw new ApiError(409, `You already have ${MAX_OPEN_REPORTS} payments waiting for confirmation. Please wait for finance to confirm them.`);
    }
    const due = await feeDueForUser(user);
    if (due !== null && !assessAmount(amount, due).accepted) {
      discard(); throw new ApiError(422, `The amount is less than the membership fee of ZMW ${due.toFixed(2)}. Please check the amount, or contact MISA if you paid in parts.`, 'AMOUNT_BELOW_FEE');
    }
    if (amountNeedsReason(amount, due) && (!amountReason || amountReason.length < 5)) {
      discard(); throw new ApiError(400, `You entered a different amount from the fee (ZMW ${due!.toFixed(2)}). Please say why (at least 5 characters).`, 'AMOUNT_REASON_REQUIRED');
    }
    const duplicateMessage = 'This payment reference has already been reported or recorded. If you have not heard from us, please contact MISA.';
    if (await prisma.payment.findUnique({ where: { referenceKey: key } })) { discard(); throw new ApiError(409, duplicateMessage, 'DUPLICATE_REFERENCE'); }

    const kb = req.file.size / 1024;
    const docId = uuidv4();
    const paymentId = uuidv4();
    try {
      await prisma.$transaction(async (tx) => {
        await tx.document.create({
          data: {
            id: docId, userId: user.id, type: 'payment_proof',
            name: String(req.file!.originalname || 'proof-of-payment').replace(/[\r\n\0]/g, ' ').slice(0, 200),
            fileName: req.file!.filename, fileSize: req.file!.size,
            fileSizeFormatted: kb < 1024 ? `${kb.toFixed(1)} KB` : `${(kb / 1024).toFixed(2)} MB`,
            mimeType: req.file!.mimetype, url: `/uploads/documents/${req.file!.filename}`, status: 'pending',
          },
        });
        await tx.payment.create({
          data: {
            id: paymentId, userId: user.id, amount, currency: 'ZMW', status: 'reported', source: 'manual', kind: isRenewal ? 'renewal' : 'registration',
            paymentMethod: methodLabel, methodDetail, reference: String(b.reference).trim().slice(0, 120), referenceKey: key,
            payerName: text(b.payerName, 120), note: amountReason ? `Different amount: ${amountReason}` : text(b.note, 1000), receivedAt, reportedAt: new Date(), proofDocumentId: docId,
            description: `${isRenewal ? 'Renewal' : 'Registration'} payment reported by member (${methodLabel})`,
          },
        });
      });
    } catch (err) {
      discard();
      const target = uniqueTarget(err);
      if (target && /referenceKey/i.test(target)) throw new ApiError(409, duplicateMessage, 'DUPLICATE_REFERENCE');
      throw err;
    }

    const memberName = `${user.firstName} ${user.lastName}`.trim();
    await logAction({
      action: 'payment.reported', category: 'payment', userId: user.id, userName: memberName, userEmail: user.email, userRole: user.role,
      targetId: paymentId, targetType: 'payment', targetName: String(b.reference).trim().slice(0, 120),
      description: `${memberName} reported a payment of ZMW ${amount.toFixed(2)} (reference ${String(b.reference).trim().slice(0, 120)}) with proof of payment`,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info',
      // Which of MISA's accounts the member says they paid into, as it read at that moment (the account can change later).
      metadata: { amount, kind: isRenewal ? 'renewal' : 'registration', proofDocumentId: docId, method: methodLabel, methodDetail, amountReason,
        account: account ? { id: account.id, type: account.type, bankName: account.bankName, accountName: account.accountName, accountNumber: account.accountNumber } : null },
    });
    sendPaymentEmail(user.email, paymentReportedEmail(memberName, amount, String(b.reference).trim()));
    void notifyFinanceOfReport(memberName, amount, String(b.reference).trim());
    res.status(201).json({ id: paymentId, status: 'reported' });
  } catch (err) {
    discard();
    sendApiError(res, err);
  }
});

// Finance records money received directly (bank, mobile-money transfer, cash at the office). Recording IS confirming.
app.post('/api/payments/record', requireFinance, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    const b = (req.body || {}) as Record<string, unknown>;
    if (!modeRules(await getPaymentsMode()).financeRecordAllowed) throw new ApiError(409, 'Recording payments is switched off.');

    const userId = typeof b.userId === 'string' ? b.userId : '';
    const kind = b.kind === 'registration' || b.kind === 'renewal' ? b.kind : null;
    const amount = typeof b.amount === 'number' ? b.amount : Number(b.amount);
    const receivedAt = new Date(String(b.receivedAt || ''));
    const methodLabel = PAYMENT_METHOD_LABELS[String(b.method || '')];
    const key = referenceKey(b.reference);
    const text = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
    if (!userId) throw new ApiError(400, 'Choose a member.');
    if (!kind) throw new ApiError(400, 'Choose Registration or Renewal.');
    if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) throw new ApiError(400, 'Enter the amount received.');
    if (isNaN(receivedAt.getTime()) || receivedAt.getTime() > Date.now() + 24 * 3600 * 1000 || receivedAt.getTime() < Date.now() - 5 * 365 * 24 * 3600 * 1000) {
      throw new ApiError(400, 'Enter the date the money was received (not in the future, and within the last 5 years).');
    }
    if (!methodLabel) throw new ApiError(400, 'Choose how it was paid.');
    if (!key) throw new ApiError(400, 'Enter the payment reference (at least 3 characters).');

    const member = await prisma.user.findFirst({ where: { AND: [{ id: userId }, memberWhere] } });
    if (!member) throw new ApiError(404, 'Member not found.');
    const due = await feeDueForUser(member);
    if (due === null) throw new ApiError(422, 'No fee is configured for this member\'s tier. Ask an administrator to check the tier settings.');
    const verdict = assessAmount(amount, due);
    if (!verdict.accepted) throw new ApiError(422, `The amount is below the fee due (ZMW ${due.toFixed(2)}); it is short by ZMW ${verdict.shortfall.toFixed(2)}.`, 'AMOUNT_BELOW_FEE');
    if (await prisma.payment.findUnique({ where: { referenceKey: key } })) throw new ApiError(409, 'This reference has already been recorded. Check the Payments list before recording it again.', 'DUPLICATE_REFERENCE');

    const paymentId = uuidv4();
    let result;
    try {
      result = await withReceiptRetry(async (tx) => {
        await tx.payment.create({
          data: {
            id: paymentId, userId, amount, currency: 'ZMW', status: 'reported', source: 'manual', kind,
            paymentMethod: methodLabel, methodDetail: text(b.methodDetail, 80), reference: String(b.reference).trim().slice(0, 120), referenceKey: key,
            payerName: text(b.payerName, 120), note: text(b.note, 1000), receivedAt, recordedById: actor.id,
            description: `${kind === 'renewal' ? 'Renewal' : 'Registration'} payment (${methodLabel})`,
          },
        });
        return confirmInTx(tx, paymentId, actor.id, due);
      });
    } catch (err) {
      const target = uniqueTarget(err);
      if (target && /referenceKey/i.test(target)) throw new ApiError(409, 'This reference has already been recorded. Check the Payments list before recording it again.', 'DUPLICATE_REFERENCE');
      throw err;
    }
    await activateMembershipCertificate(member.id, result.applied?.endDate ?? null);
    await auditPayment(req, 'payment.recorded', `Recorded ${kind} payment of ZMW ${amount.toFixed(2)} for ${member.firstName} ${member.lastName} (${result.payment.receiptNumber})`,
      { id: paymentId, name: result.payment.receiptNumber || paymentId },
      { kind, amount, reference: String(b.reference).trim(), receivedAt: receivedAt.toISOString(), membershipHeld: !!result.applied?.held, overpaidBy: verdict.overpaidBy });
    sendPaymentEmail(result.payment.user.email, paymentConfirmedEmail(`${result.payment.user.firstName} ${result.payment.user.lastName}`.trim(), result.payment.amount, result.payment.receiptNumber || '', { renewal: kind === 'renewal', held: !!result.applied?.held, memberNumber: result.payment.user.memberNumber, footer: (await getOrgSettings()).receiptFooter }));
    res.status(201).json({ payment: result.payment, membershipHeld: !!result.applied?.held, overpaidBy: verdict.overpaidBy });
  } catch (err) {
    sendApiError(res, err);
  }
});

// Finance confirms a payment a member reported ("I've paid"). Confirming twice is harmless.
app.post('/api/payments/:id/confirm', requireFinance, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    const pre = await prisma.payment.findUnique({ where: { id: req.params.id }, include: { user: true } });
    if (!pre) throw new ApiError(404, 'Payment not found');
    const due = await feeDueForUser(pre.user);
    const result = await withReceiptRetry((tx) => confirmInTx(tx, req.params.id, actor.id, due));
    if (!result.already) {
      await activateMembershipCertificate(pre.userId, result.applied?.endDate ?? null);
      sendPaymentEmail(result.payment.user.email, paymentConfirmedEmail(`${result.payment.user.firstName} ${result.payment.user.lastName}`.trim(), result.payment.amount, result.payment.receiptNumber || '', { renewal: result.payment.kind === 'renewal', held: !!result.applied?.held, memberNumber: result.payment.user.memberNumber, footer: (await getOrgSettings()).receiptFooter }));
      await auditPayment(req, 'payment.confirmed', `Confirmed payment of ZMW ${result.payment.amount.toFixed(2)} for ${pre.user.firstName} ${pre.user.lastName} (${result.payment.receiptNumber})`,
        { id: pre.id, name: result.payment.receiptNumber || pre.id }, { membershipHeld: !!result.applied?.held, reference: pre.reference });
    }
    res.json({ payment: result.payment, alreadyConfirmed: result.already, membershipHeld: !!result.applied?.held });
  } catch (err) {
    sendApiError(res, err);
  }
});

// Finance: "We could not find this payment". The reference is freed so the member can report again.
app.post('/api/payments/:id/reject', requireFinance, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 3 || reason.length > 500) throw new ApiError(400, 'Please tell the member why (3 to 500 characters).');
    const done = await prisma.payment.updateMany({
      where: { id: req.params.id, status: 'reported', source: 'manual' },
      data: { status: 'rejected', rejectedReason: reason, rejectedById: actor.id, rejectedAt: new Date(), referenceKey: null },
    });
    if (done.count === 0) throw new ApiError(409, 'Only a payment that is waiting for confirmation can be marked as not found.');
    const payment = await prisma.payment.findUnique({ where: { id: req.params.id }, include: { user: { select: { firstName: true, lastName: true, email: true } } } });
    if (payment) sendPaymentEmail(payment.user.email, paymentNotFoundEmail(`${payment.user.firstName} ${payment.user.lastName}`.trim(), payment.reference || '', reason));
    await auditPayment(req, 'payment.rejected', `Marked a reported payment as not found for ${payment?.user.firstName} ${payment?.user.lastName}: ${reason}`,
      { id: req.params.id, name: payment?.reference || req.params.id }, { reason, reference: payment?.reference });
    res.json({ payment });
  } catch (err) {
    sendApiError(res, err);
  }
});

// Admin: cancel a payment. The row stays (struck through) with who, when and why; the reference becomes free again.
// The membership is NOT changed automatically: if the payment had started or extended one, adjust it with the
// existing admin tools, which are listed under "Manual changes".
app.post('/api/payments/:id/cancel', requireAdmin, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const actor = (req as any).user;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 5 || reason.length > 500) throw new ApiError(400, 'Please give a reason (5 to 500 characters).');
    const done = await prisma.payment.updateMany({
      where: { id: req.params.id, status: { not: 'cancelled' } },
      data: { status: 'cancelled', cancelledById: actor.id, cancelledAt: new Date(), cancelReason: reason, referenceKey: null },
    });
    if (done.count === 0) throw new ApiError(409, 'This payment is already cancelled (or does not exist).');
    const payment = await prisma.payment.findUnique({ where: { id: req.params.id }, include: { user: { select: { firstName: true, lastName: true } } } });
    await auditPayment(req, 'payment.cancelled', `Cancelled payment ${payment?.receiptNumber || req.params.id} for ${payment?.user.firstName} ${payment?.user.lastName}. Reason: ${reason}`,
      { id: req.params.id, name: payment?.receiptNumber || req.params.id }, { reason, amount: payment?.amount, hadMembership: !!payment?.subscriptionId }, 'warning');
    res.json({ payment, membershipUnchanged: !!payment?.subscriptionId });
  } catch (err) {
    sendApiError(res, err);
  }
});

app.get('/api/payments/export', requireStaff, async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: buildPaymentFilter(req.query), orderBy: [{ receivedAt: 'desc' }, { createdAt: 'desc' }], take: 5000,
      include: { user: { select: { firstName: true, lastName: true, email: true, memberNumber: true } } },
    });
    const ids = [...new Set(payments.flatMap((p) => [p.recordedById, p.confirmedById]).filter((v): v is string => !!v))];
    const people = ids.length ? await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } }) : [];
    const nameById = new Map(people.map((u) => [u.id, `${u.firstName} ${u.lastName}`.trim()]));
    const header = ['Date received', 'Member', 'Member number', 'Type', 'Amount (ZMW)', 'Method', 'Source', 'Reference', 'Recorded by', 'Confirmed by', 'Receipt no.', 'Status', 'Cancel reason'];
    const rows = payments.map((p) => [
      (p.receivedAt ?? p.createdAt).toISOString().slice(0, 10), `${p.user.firstName} ${p.user.lastName}`, p.user.memberNumber || '', p.kind || '',
      p.amount.toFixed(2), p.paymentMethod, p.source === 'manual' ? 'Manual' : 'Online (PrimePay)', p.reference || p.transactionId || '',
      p.recordedById ? nameById.get(p.recordedById) || '' : '', p.confirmedById ? nameById.get(p.confirmedById) || '' : '', p.receiptNumber || '', p.status, p.cancelReason || '',
    ].map(csvCell).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="payments.csv"');
    res.send([header.map(csvCell).join(','), ...rows].join('\r\n'));
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin: every use of the tools that can start or change a membership without a payment.
const MANUAL_CHANGE_ACTIONS = ['subscription.validity.updated', 'subscription.override', 'subscription.complimentary'];
app.get('/api/payments/manual-changes', requireAdmin, async (_req, res) => {
  try {
    const rows = await prisma.auditlog.findMany({ where: { action: { in: MANUAL_CHANGE_ACTIONS } }, orderBy: { timestamp: 'desc' }, take: 300 });
    res.json(rows.map((r) => ({
      id: r.id, timestamp: r.timestamp, action: r.action, who: r.userName, whoEmail: r.userEmail, member: r.targetName || null,
      description: r.description,
      reason: (r.metadata && typeof r.metadata === 'object' && !Array.isArray(r.metadata) && typeof (r.metadata as Record<string, unknown>).reason === 'string') ? (r.metadata as Record<string, string>).reason : null,
    })));
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Admin creates finance accounts (never public registration). The person gets an email link to set their own password.
app.get('/api/finance-accounts', requireAdmin, async (_req, res) => {
  try {
    const rows = await prisma.user.findMany({ where: { role: 'finance' }, select: { id: true, firstName: true, lastName: true, email: true, createdAt: true, password: true, membershipStatus: true, totpEnabled: true, lastLogin: true }, orderBy: { createdAt: 'asc' } });
    res.json(rows.map(({ password, membershipStatus, totpEnabled, ...r }) => ({ ...r, passwordSet: !!password, active: membershipStatus !== 'inactive', twoFactorEnabled: !!totpEnabled })));
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/finance-accounts', requireAdmin, async (req, res) => {
  try {
    const b = (req.body || {}) as Record<string, unknown>;
    const email = typeof b.email === 'string' ? b.email.toLowerCase().trim() : '';
    const firstName = typeof b.firstName === 'string' ? b.firstName.trim().slice(0, 60) : '';
    const lastName = typeof b.lastName === 'string' ? b.lastName.trim().slice(0, 60) : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190 || !firstName || !lastName) {
      throw new ApiError(400, 'A valid email, first name and last name are required.');
    }
    let created;
    try {
      created = await prisma.user.create({
        data: {
          id: uuidv4(), email, firstName, lastName, role: 'finance',
          // A finance account is not a membership: the tier column is required, so it holds the staff marker.
          membershipTier: 'admin', membershipCategory: null, membershipStatus: 'active', registrationStatus: 'approved',
        },
      });
    } catch (err) {
      if (uniqueTarget(err) !== null) throw new ApiError(409, 'An account with this email already exists.');
      throw err;
    }
    let inviteSent = false;
    try { await sendSetPasswordInvite(created); inviteSent = true; } catch (e) { console.error('Finance invite email failed:', e); }
    await auditPayment(req, 'finance.account.created', `Created finance account for ${firstName} ${lastName} (${email})`, null, { financeUserId: created.id, email }, 'warning');
    res.status(201).json({ id: created.id, firstName, lastName, email, inviteSent });
  } catch (err) {
    sendApiError(res, err);
  }
});

// Finance account controls (admin): deactivate (ends their sessions at once), reactivate, resend the set-password link.
const findFinanceAccount = async (id: string) => {
  const u = await prisma.user.findUnique({ where: { id } });
  if (!u || u.role !== 'finance') throw new ApiError(404, 'Finance account not found');
  return u;
};
app.post('/api/finance-accounts/:id/deactivate', requireAdmin, async (req, res) => {
  try {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    if (reason.length < 5) throw new ApiError(400, 'Give a reason (at least 5 characters).');
    const u = await findFinanceAccount(req.params.id);
    await prisma.user.update({ where: { id: u.id }, data: { membershipStatus: 'inactive', tokenValidAfter: new Date(), resetToken: null, resetTokenExpiry: null } });
    await auditPayment(req, 'finance.account.deactivated', `Deactivated finance account ${u.firstName} ${u.lastName} (${u.email}). Reason: ${reason}`, null, { financeUserId: u.id, reason }, 'warning');
    res.json({ success: true });
  } catch (err) { sendApiError(res, err); }
});
app.post('/api/finance-accounts/:id/reactivate', requireAdmin, async (req, res) => {
  try {
    const u = await findFinanceAccount(req.params.id);
    await prisma.user.update({ where: { id: u.id }, data: { membershipStatus: 'active' } });
    await auditPayment(req, 'finance.account.reactivated', `Reactivated finance account ${u.firstName} ${u.lastName} (${u.email})`, null, { financeUserId: u.id }, 'warning');
    res.json({ success: true });
  } catch (err) { sendApiError(res, err); }
});
app.post('/api/finance-accounts/:id/resend-invite', requireAdmin, async (req, res) => {
  try {
    const u = await findFinanceAccount(req.params.id);
    if (u.membershipStatus === 'inactive') throw new ApiError(409, 'Reactivate the account first.');
    if (!isEmailConfigured()) throw new ApiError(409, 'E-mail is not set up on this server, so no link can be sent. Use npm run seed:finance on the server instead.');
    await sendSetPasswordInvite(u);
    await auditPayment(req, 'finance.account.invite_resent', `Sent a new set-password link to finance account ${u.email}`, null, { financeUserId: u.id }, 'info');
    res.json({ success: true });
  } catch (err) { sendApiError(res, err); }
});

// ─── Organisation settings (admin changes, staff read) ───────────────────────────────────────────
app.get('/api/config/org', requireStaff, async (_req, res) => {
  try { res.json(await getOrgSettings()); } catch (err) { res.status(500).json({ error: publicError(err) }); }
});
app.put('/api/config/org', requireAdmin, async (req, res) => {
  try {
    const actor = actorOf(req);
    orgSettingsCache = null;
    const current = await getOrgSettings();
    const { value, errors } = validateOrgSettings((req.body || {}) as Record<string, unknown>, current);
    if (errors.length) return res.status(400).json({ error: errors.join(' '), errors });
    // Never let an administrator require two-step sign-in for admins while their own is off (they would be stopped at once).
    if (value.require2faAdmin && !current.require2faAdmin) {
      const me = await prisma.user.findUnique({ where: { id: actor.userId }, select: { totpEnabled: true } });
      if (!me?.totpEnabled) return res.status(409).json({ error: 'Turn on your own two-step sign-in (My account) before requiring it for all administrators.' });
    }
    const changed = (Object.keys(value) as Array<keyof OrgSettings>).filter((k) => value[k] !== current[k]);
    if (changed.length === 0) return res.json(value);
    await setSystemConfig(ORG_SETTINGS_KEY, JSON.stringify(value), actor.userId);
    orgSettingsCache = null;
    await logAction({
      action: 'config.org.updated', category: 'system',
      userId: actor.userId, userName: actor.userName, userEmail: actor.userEmail, userRole: 'admin',
      description: `Organisation settings changed: ${changed.map((k) => `${k} ${JSON.stringify(current[k])} → ${JSON.stringify(value[k])}`).join('; ')}`.slice(0, 1900),
      metadata: { changed, before: Object.fromEntries(changed.map((k) => [k, current[k]])), after: Object.fromEntries(changed.map((k) => [k, value[k]])) },
      ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'warning',
    });
    res.json(value);
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});

// ─── My account: security and e-mail notifications (any signed-in staff member, about themselves only) ──
app.get('/api/me/security/sign-ins', authenticateToken, async (req, res) => {
  try {
    const me = (req as any).user as SessionUser; // eslint-disable-line @typescript-eslint/no-explicit-any
    const rows = await prisma.auditlog.findMany({
      where: { userId: me.id, action: { in: ['user.login', 'auth.2fa.failed', 'auth.2fa.recovery_used', 'auth.sessions.revoked'] } },
      orderBy: { timestamp: 'desc' },
      take: 10,
      select: { id: true, action: true, timestamp: true, ipAddress: true, userAgent: true },
    });
    res.json(rows);
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});
// Ends every other session: tokens issued before this moment stop working. This browser gets a fresh token.
app.post('/api/me/security/sign-out-others', authenticateToken, async (req, res) => {
  try {
    const me = (req as any).user as SessionUser; // eslint-disable-line @typescript-eslint/no-explicit-any
    const cutoff = new Date(Math.floor(Date.now() / 1000) * 1000); // whole second, so the new token (same second) stays valid
    const u = await prisma.user.update({ where: { id: me.id }, data: { tokenValidAfter: cutoff } });
    const isStaffUser = u.role === 'admin' || u.role === 'finance';
    const token = jwt.sign({ id: u.id, email: u.email, role: u.role, membershipStatus: u.membershipStatus }, JWT_SECRET,
      isStaffUser ? { ...JWT_SIGN_OPTIONS, expiresIn: `${(await getOrgSettings()).staffSessionHours}h` } : JWT_SIGN_OPTIONS);
    await logAction({ action: 'auth.sessions.revoked', category: 'auth', userId: u.id, userName: `${u.firstName} ${u.lastName}`, userEmail: u.email, userRole: u.role, description: 'Signed out of all other devices', ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info' });
    res.json({ token });
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});
app.get('/api/me/notification-settings', requireStaff, async (req, res) => {
  try { res.json(await getNotifySettings((req as any).user.id)); } catch (err) { res.status(500).json({ error: publicError(err) }); } // eslint-disable-line @typescript-eslint/no-explicit-any
});
app.put('/api/me/notification-settings', requireStaff, async (req, res) => {
  try {
    const me = (req as any).user as SessionUser; // eslint-disable-line @typescript-eslint/no-explicit-any
    const current = await getNotifySettings(me.id);
    const b = (req.body || {}) as Record<string, unknown>;
    const next: NotifySettings = {
      paymentReported: typeof b.paymentReported === 'boolean' ? b.paymentReported : current.paymentReported,
      applicationSubmitted: typeof b.applicationSubmitted === 'boolean' ? b.applicationSubmitted : current.applicationSubmitted,
    };
    await setSystemConfig(notifyKey(me.id), JSON.stringify(next), me.id);
    res.json(next);
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});

// ─── PrimePay Mobile Money ───────────────────────────────────────────────────

// PrimePay callbacks. Before: the credentials were compared with !==, and when the two environment variables
// were empty a caller could simply send empty strings to pass, then mark their own payment "completed".
// Now: no credentials configured = every callback refused; comparison is constant-time.
const safeEqual = (supplied: unknown, expected: string): boolean => {
  const a = Buffer.from(String(supplied ?? ''));
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const callbackAuthorised = (data: { username?: unknown; password?: unknown }): boolean =>
  !!PRIMEPAY_CALLBACK_USERNAME && !!PRIMEPAY_CALLBACK_PASSWORD &&
  safeEqual(data?.username, PRIMEPAY_CALLBACK_USERNAME) && safeEqual(data?.password, PRIMEPAY_CALLBACK_PASSWORD);

// Turn the mobile-money provider's raw failure text into something a member can act on.
const describePaymentFailure = (raw?: string): string => {
  const m = String(raw || '').toLowerCase();
  if (/insufficient|not enough|low balance|balance/.test(m)) return 'Insufficient funds in your mobile money wallet. Top up and try again.';
  if (/pin|incorrect|invalid.*(code|credential)|wrong/.test(m)) return 'The payment was not approved: the PIN was incorrect or not entered. Please try again.';
  if (/cancel|declin|reject|denied|refus/.test(m)) return 'The payment was cancelled or declined on your phone. You can try again whenever you are ready.';
  if (/time.?out|expired|no response|not respond/.test(m)) return 'The payment prompt timed out before it was approved. Please try again and approve it promptly.';
  if (/limit|exceed/.test(m)) return 'The payment was blocked by a transaction limit on your mobile money account.';
  return raw && raw.trim() ? `The payment was not completed: ${raw.trim()}` : 'The payment was not completed. Please try again.';
};

app.post('/api/payments/mobile-money/initiate', authenticateToken, requirePrimePayMode, paymentLimiter, async (req, res) => {
  try {
    const { userId, amount, accountNumber, currency = 'ZMW', narration, email, tier, billingPeriod } = req.body as {
      userId: string; amount: number; accountNumber: string; currency?: string;
      narration?: string; email?: string; tier: string; billingPeriod: string;
    };

    if (!userId || !amount || !accountNumber || !tier) {
      return res.status(400).json({ error: 'userId, amount, accountNumber, and tier are required' });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const payer = (req as any).user;
    if (payer?.role !== 'admin' && String(userId) !== String(payer?.id)) {
      return res.status(403).json({ error: 'You can only pay for your own membership' });
    }
    const normalisedNumber = String(accountNumber).replace(/\D/g, '').replace(/^0/, '260');
    if (!/^260\d{9}$/.test(normalisedNumber)) {
      return res.status(400).json({ error: 'Please enter a valid Zambian mobile money number, for example 0977 123 456.' });
    }

    assertPrimePayConfigured();

    const allowed = await assertTierAllowedForUser(userId, tier);
    if (!allowed.allowed) {
      return res.status(allowed.status).json({ error: allowed.error });
    }
    const expectedFee = await getTierFeeFromDb(tier);
    if (!expectedFee) {
      return res.status(400).json({ error: 'Invalid or inactive membership tier' });
    }
    // Associate members (media training institutions, journalists' associations, etc.)
    // pay half the fee of the category they apply for.
    const payingUser = await prisma.user.findUnique({ where: { id: userId }, select: { isAssociate: true, firstName: true, lastName: true, memberNumber: true } });
    const expectedAmount = payingUser?.isAssociate ? expectedFee.price / 2 : expectedFee.price;
    if (Number(amount) !== expectedAmount) {
      return res.status(400).json({ error: `Invalid amount for ${tier} tier${payingUser?.isAssociate ? ' (associate)' : ''}. Expected ${expectedAmount} ${expectedFee.currency}.` });
    }

    const externalRef = `MISA-${userId.slice(0, 8)}-${Date.now()}`;
    // Name (and member number, once assigned) so the payment is identifiable on PrimePay.
    const payerName = [payingUser?.firstName, payingUser?.lastName].filter(Boolean).join(' ').trim();
    const payerLabel = payingUser?.memberNumber ? `${payingUser.memberNumber} ${payerName}`.trim() : (payerName || userId.slice(0, 8));

    await initiateCollection(
      {
        payer_number: accountNumber.replace(/\D/g, '').replace(/^0/, '260'),
        external_reference: externalRef,
        payment_narration: `MISA ${payerLabel} - ${tier}`,
        currency,
        amount: amount.toString(),
        account_number: userId.replace(/-/g, '').slice(0, 16),
      },
      PRIMEPAY_API_KEY
    );

    const payment = await prisma.payment.create({
      data: {
        id: uuidv4(),
        userId,
        amount,
        currency,
        status: 'pending',
        paymentMethod: 'MobileMoney',
        transactionId: externalRef,
        description: narration || `MISA Membership - ${tier}`,
        tier,
        billingPeriod,
      }
    });

    await logAction({
      action: 'payment.initiate',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'payment',
      userId,
      userName: email || userId,
      userEmail: email || '',
      userRole: 'member',
      targetId: payment.id,
      targetType: 'payment',
      description: `Mobile money payment initiated for ${tier} (ZMW ${amount})`,
      metadata: { externalRef, accountNumber },
      severity: 'info',
    });

    res.json({
      payment,
      provider: { referenceId: externalRef },
      message: 'Payment prompt sent. Approve it on your phone.',
    });
  } catch (err) {
    console.error('Mobile money initiation error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to initiate mobile money payment' });
  }
});

app.get('/api/payments/mobile-money/status', authenticateToken, requirePrimePayMode, async (req, res) => {
  try {
    const { referenceId } = req.query;
    if (!referenceId) return res.status(400).json({ error: 'referenceId is required' });

    assertPrimePayConfigured();

    const primePayStatus = await fetchCollectionStatus(String(referenceId), PRIMEPAY_API_KEY);

    const payment = await prisma.payment.findFirst({ where: { transactionId: String(referenceId) } });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asker = (req as any).user;
    if (payment && asker?.role !== 'admin' && payment.userId !== asker?.id) {
      return res.status(403).json({ error: 'That payment does not belong to you' });
    }

    if (!primePayStatus) {
      return res.json({ referenceId, status: 'pending', provider: null });
    }

    const internalStatus = mapCollectionStatus(primePayStatus.final_status);

    if (payment && payment.status !== internalStatus) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });

      if (internalStatus === 'completed' && payment.tier && payment.billingPeriod && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod, payment.id);
        } catch (err) {
          console.error('Subscription activation failed:', err);
        }
      }
    }

    res.json({
      referenceId,
      status: internalStatus,
      message: internalStatus === 'failed' ? describePaymentFailure(primePayStatus.response_message) : undefined,
      provider: primePayStatus,
    });
  } catch (err) {
    console.error('Mobile money status error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch payment status' });
  }
});

// PrimePay mobile money callback (registered with PrimePay during onboarding)
app.post('/api/payments/mobile-money/callback', async (req, res) => {
  try {
    const data = req.body as PrimePayCallbackPayload;
    if (!callbackAuthorised(data)) {
      return res.status(401).json({ error: 'Invalid callback credentials' });
    }
    // Manual mode: acknowledge so PrimePay stops retrying, but change nothing.
    if (!modeRules(await getPaymentsMode()).primePayAllowed) {
      return res.json({ received: true, ignored: true });
    }
    const externalRef = data.order_id;
    if (!externalRef) return res.status(400).json({ error: 'Missing order_id' });

    const claimedStatus = mapCollectionStatus(data.final_status);
    // Never trust a callback body on its own: if it says "paid", ask PrimePay directly.
    let internalStatus: string = claimedStatus;
    if (claimedStatus === 'completed') {
      try {
        const check = await fetchCollectionStatus(externalRef, PRIMEPAY_API_KEY);
        internalStatus = check && Number(check.final_status) === 300 ? 'completed' : 'pending';
      } catch (verifyErr) {
        console.error('Could not verify callback with PrimePay:', verifyErr);
        return res.status(503).json({ error: 'Could not verify the payment yet' });
      }
    }

    const payment = await prisma.payment.findFirst({ where: { transactionId: externalRef } });
    if (payment && payment.status !== 'completed') {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });

      if (internalStatus === 'completed' && payment.tier && payment.billingPeriod && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod, payment.id);
        } catch (err) {
          console.error('Subscription activation from callback failed:', err);
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// ─── PrimePay Card Payments ─────────────────────────────────────────────────

app.post('/api/payments/initiate-card', authenticateToken, requirePrimePayMode, paymentLimiter, async (req, res) => {
  if (process.env.ENABLE_CARD_PAYMENTS !== 'true') {
    return res.status(410).json({ error: 'Card payments are not enabled. Please pay with mobile money.' });
  }
  try {
    const {
      userId, email, firstName, lastName, phone, address,
      membershipTier, cardNumber, expirationMonth, expirationYear, cvn,
    } = req.body as {
      userId: string; email: string; firstName: string; lastName: string;
      phone: string; address?: string; membershipTier: string;
      cardNumber: string; expirationMonth: string; expirationYear: string; cvn: string;
    };

    if (!userId || !email || !firstName || !lastName || !membershipTier || !cardNumber || !expirationMonth || !expirationYear || !cvn) {
      return res.status(400).json({ error: 'Missing required card payment fields' });
    }

    assertPrimePayConfigured();

    const tierFee = await getTierFeeFromDb(membershipTier);
    if (!tierFee) return res.status(400).json({ error: 'Invalid or inactive membership tier' });

    const allowed = await assertTierAllowedForUser(userId, membershipTier);
    if (!allowed.allowed) return res.status(allowed.status).json({ error: allowed.error });

    // Associate members pay half the category fee.
    const cardAssociateUser = await prisma.user.findUnique({ where: { id: userId }, select: { isAssociate: true } });
    const cardExpectedAmount = cardAssociateUser?.isAssociate ? tierFee.price / 2 : tierFee.price;
    const externalRef = `MISA-CARD-${userId.slice(0, 8)}-${Date.now()}`;
    const redirectUrl = `${APP_BASE_URL}/dashboard?tab=subscription&payment_ref=${externalRef}`;

    const cardResponse = await initiateCardPayment(
      {
        first_name: firstName,
        last_name: lastName,
        email,
        phone_number: phone.replace(/\D/g, '').replace(/^0/, '260'),
        address: address || 'Zambia',
        external_ref: externalRef,
        narration: `MISA ${tierFee.name} - Annual Membership`,
        currency: 'ZMW',
        amount: cardExpectedAmount.toString(),
        card_number: cardNumber.replace(/\s/g, ''),
        expiration_month: expirationMonth,
        expiration_year: expirationYear,
        cvn,
        redirect_url: redirectUrl,
      },
      PRIMEPAY_API_KEY
    );

    const payment = await prisma.payment.create({
      data: {
        id: uuidv4(),
        userId,
        amount: cardExpectedAmount,
        currency: 'ZMW',
        status: 'pending',
        paymentMethod: 'Card',
        transactionId: externalRef,
        description: `${tierFee.name} - Annual Membership`,
        tier: membershipTier,
        billingPeriod: 'yearly',
      }
    });

    await logAction({
      action: 'payment.initiate',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'payment',
      userId,
      userEmail: email,
      userRole: 'member',
      targetId: payment.id,
      targetType: 'payment',
      userName: `${firstName} ${lastName}`,
      description: `Card payment initiated for ${tierFee.name} (ZMW ${tierFee.price})`,
      metadata: { externalRef },
      severity: 'info',
    });

    res.json({
      payment,
      redirectUrl: cardResponse.redirect_url,
      externalRef,
      amount: tierFee.price,
      currency: 'ZMW',
    });
  } catch (err) {
    console.error('Card payment initiation error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to initiate card payment' });
  }
});

// PrimePay card payment callback (registered with PrimePay during onboarding)
app.post('/api/payments/card/callback', async (req, res) => {
  try {
    const data = req.body as PrimePayCallbackPayload;
    if (!callbackAuthorised(data)) {
      return res.status(401).json({ error: 'Invalid callback credentials' });
    }
    if (!modeRules(await getPaymentsMode()).primePayAllowed) {
      return res.json({ received: true, ignored: true });
    }
    const externalRef = data.order_id;
    if (!externalRef) return res.status(400).json({ error: 'Missing order_id' });

    const claimedStatus = data.final_status === 300 ? 'completed' : 'failed';
    let internalStatus: string = claimedStatus;
    if (claimedStatus === 'completed') {
      try {
        const check = await fetchCollectionStatus(externalRef, PRIMEPAY_API_KEY);
        internalStatus = check && Number(check.final_status) === 300 ? 'completed' : 'pending';
      } catch (verifyErr) {
        console.error('Could not verify card callback with PrimePay:', verifyErr);
        return res.status(503).json({ error: 'Could not verify the payment yet' });
      }
    }

    const payment = await prisma.payment.findFirst({ where: { transactionId: externalRef } });
    if (payment && payment.status !== 'completed') {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });

      if (internalStatus === 'completed' && payment.tier && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod || 'yearly', payment.id);
        } catch (err) {
          console.error('Subscription activation from card callback failed:', err);
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Handle redirect back from PrimePay card payment page
app.get('/api/payments/card/return', async (req, res) => {
  try {
    if (!modeRules(await getPaymentsMode()).primePayAllowed) {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&error=online_payments_off`);
    }
    const { external_ref, status } = req.query;
    if (!external_ref) {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&error=missing_ref`);
    }

    // SECURITY: never trust the URL status param to activate a paid membership.
    // Verify the real status server-side with PrimePay before any activation.
    const payment = await prisma.payment.findFirst({ where: { transactionId: String(external_ref) } });
    if (!payment) {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&error=unknown_ref`);
    }

    // If a trusted callback already completed this payment, just reflect it.
    if (payment.status === 'completed') {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=success`);
    }

    let verified = false;
    try {
      const statusResp = await fetchCollectionStatus(String(external_ref), PRIMEPAY_API_KEY);
      verified = !!statusResp && Number(statusResp.final_status) === 300;
    } catch (e) {
      console.error('PrimePay return verification failed:', e);
      // Do not activate on verification error; let the callback settle it.
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=pending`);
    }

    if (verified) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: 'completed' } });
      if (payment.tier && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod || 'yearly', payment.id);
        } catch (err) {
          console.error('Subscription activation on return failed:', err);
        }
      }
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=success`);
    }

    return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=failed`);
  } catch (err) {
    res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&error=server_error`);
  }
});

app.get('/api/certificates/current', authenticateToken, async (req, res) => {
  try {
    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asker = (req as any).user;
    if (asker?.role !== 'admin' && String(userId) !== String(asker?.id)) {
      return res.status(403).json({ error: 'You can only view your own certificate' });
    }

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    if (!activeSubscription) return res.json(null);

    let certificate = await prisma.document.findFirst({
      where: {
        userId: String(userId),
        type: 'certificate',
        status: 'verified',
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }]
      },
      orderBy: { uploadedAt: 'desc' }
    });

    if (!certificate) {
      certificate = await upsertMembershipCertificate(String(userId), activeSubscription.endDate);
    }

    res.json(certificate);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/certificates/issue', requireAdmin, async (req, res) => {
  try {
    const { userId } = req.body as { userId?: string };
    if (!userId) return res.status(400).json({ error: 'User ID is required' });

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    if (!activeSubscription) {
      return res.status(400).json({ error: 'Cannot issue certificate without an active subscription' });
    }

    const certificate = await upsertMembershipCertificate(String(userId), activeSubscription.endDate);
    res.json(certificate);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Backup & Disaster Recovery API
// ─── Real database backups (mysqldump) ──────────────────────────────────────
// Where in-app backups are written. Override with BACKUP_DIR in server/.env.
const BACKUP_DIR = process.env.BACKUP_DIR || path.resolve(__dirname, '../../backups');

function parseDbUrl() {
  const url = process.env.DATABASE_URL || '';
  const m = url.match(/mysql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/([^?]+)/);
  if (!m) throw new Error('Could not parse DATABASE_URL');
  return { user: m[1], password: m[2], host: m[3], port: m[4], database: m[5] };
}

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

// ensure a single "Manual Backups" config exists to satisfy the FK, return its id
async function getManualBackupConfigId(): Promise<string> {
  let cfg = await prisma.backupconfig.findFirst({ where: { name: 'Manual Backups' } });
  if (!cfg) {
    cfg = await prisma.backupconfig.create({
      data: {
        id: uuidv4(), name: 'Manual Backups', type: 'full', frequency: 'manual',
        retentionDays: 365, enabled: true, storageLocation: BACKUP_DIR,
        compressionEnabled: false, encryptionEnabled: false, nextRun: null,
      },
    });
  }
  return cfg.id;
}

// POST run a real full-database backup now
app.post('/api/backup/run', requireAdmin, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = (req as any).user;
    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
    const db = parseDbUrl();
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    // With BACKUP_ENCRYPTION_KEY set the dump is compressed and encrypted (AES-256-GCM) while it is written, so a
    // plain-text copy of the member data never touches the disk. Decrypt with `npm run decrypt-backup`.
    const passphrase = process.env.BACKUP_ENCRYPTION_KEY || '';
    if (passphrase && passphrase.length < MIN_PASSPHRASE_LENGTH) {
      return res.status(400).json({ error: `BACKUP_ENCRYPTION_KEY must be at least ${MIN_PASSPHRASE_LENGTH} characters long.` });
    }
    const encrypted = passphrase.length > 0;
    const filename = encrypted ? `misamdb_${ts}.sql.gz.enc` : `misamdb_${ts}.sql`;
    const filepath = path.join(BACKUP_DIR, filename);
    const configId = await getManualBackupConfigId();
    const started = Date.now();

    try {
      const child = execFile(
        'mysqldump',
        ['-h', db.host, '-P', db.port, '-u', db.user, '--no-tablespaces', '--single-transaction', '--routines', db.database],
        { env: { ...process.env, MYSQL_PWD: db.password }, maxBuffer: 1024 * 1024 * 512 }
      );
      let errBuf = '';
      child.stderr?.on('data', (d) => { errBuf += d.toString(); });
      const exited = new Promise<void>((resolve, reject) => {
        child.on('error', reject);
        child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(errBuf || `mysqldump exited ${code}`))));
      });
      const out = fs.createWriteStream(filepath, { mode: 0o600 });
      let enc: ReturnType<typeof createBackupEncryptor> | null = null;
      if (encrypted) { enc = createBackupEncryptor(passphrase); out.write(enc.header); }
      const written = enc
        ? streamPipeline(child.stdout!, zlib.createGzip(), enc.cipher, out)
        : streamPipeline(child.stdout!, out);
      await Promise.all([exited, written]);
      if (enc) fs.appendFileSync(filepath, enc.cipher.getAuthTag());
    } catch (dumpErr) {
      fs.promises.unlink(filepath).catch(() => {});
      throw dumpErr;
    }

    const stat = fs.statSync(filepath);
    const durationSec = Math.round((Date.now() - started) / 1000);
    const record = await prisma.backup.create({
      data: {
        id: uuidv4(), configId, configName: 'Manual Backups', type: 'full',
        status: 'completed', size: stat.size, sizeFormatted: humanSize(stat.size),
        duration: durationSec, completedAt: new Date(), storageLocation: filepath,
        compressed: encrypted, encrypted, createdBy: admin?.id || 'admin',
      },
    });

    // record last-backup time for the weekly reminder
    await prisma.systemconfig.upsert({
      where: { key: 'backup_last_run' },
      update: { value: new Date().toISOString(), updatedBy: admin?.id || null },
      create: { id: uuidv4(), key: 'backup_last_run', value: new Date().toISOString(), updatedAt: new Date() },
    });

    await logAction({
      action: 'backup.run', category: 'system',
      userId: admin?.id || 'system', userName: 'Administrator',
      userEmail: admin?.email || '', userRole: 'admin',
      description: `Database backup created (${humanSize(stat.size)}${encrypted ? ', encrypted' : ', NOT encrypted'})`,
      ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info',
    });

    res.json(record);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// GET list of real backups (completed, from the manual config), newest first
app.get('/api/backup/list', requireAdmin, async (req, res) => {
  try {
    // ?page= pages through every backup (adds total/page/pageSize/totalPages); without it the newest 100 as before.
    const paging = readPageRequest(req.query as Record<string, unknown>);
    const backupWhere = { configName: 'Manual Backups' };
    const total = paging ? await prisma.backup.count({ where: backupWhere }) : 0;
    const window = paging ? clampPage(paging, total) : null;
    const rows = await prisma.backup.findMany({
      where: backupWhere,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: window ? window.skip : undefined,
      take: window ? window.pageSize : 100,
    });
    // annotate with whether the file still exists on disk
    const list = rows.map((b) => ({
      id: b.id, sizeFormatted: b.sizeFormatted, size: b.size,
      createdAt: b.createdAt, status: b.status, duration: b.duration,
      fileExists: !!b.storageLocation && fs.existsSync(b.storageLocation),
      filename: b.storageLocation ? path.basename(b.storageLocation) : null,
    }));
    // reminder info
    const last = await prisma.systemconfig.findUnique({ where: { key: 'backup_last_run' } });
    const reminderCfg = await prisma.systemconfig.findUnique({ where: { key: 'backup_reminder_enabled' } });
    const lastRun = last?.value || null;
    const daysSince = lastRun ? Math.floor((Date.now() - new Date(lastRun).getTime()) / 86400000) : null;
    res.json({
      backups: list,
      ...(paging ? { total, page: window!.page, pageSize: window!.pageSize, totalPages: window!.totalPages } : {}),
      lastRun,
      daysSinceLastBackup: daysSince,
      reminderEnabled: reminderCfg ? reminderCfg.value === 'true' : true,
      reminderDue: (reminderCfg ? reminderCfg.value === 'true' : true) && (daysSince === null || daysSince >= 7),
    });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// GET download a real backup file
app.get('/api/backup/download-file/:id', requireAdmin, async (req, res) => {
  try {
    const b = await prisma.backup.findUnique({ where: { id: req.params.id } });
    if (!b || !b.storageLocation || !fs.existsSync(b.storageLocation)) {
      return res.status(404).json({ error: 'Backup file not found' });
    }
    res.download(b.storageLocation, path.basename(b.storageLocation));
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// PUT toggle the weekly backup reminder
app.put('/api/backup/reminder', requireAdmin, async (req, res) => {
  try {
    const enabled = req.body?.enabled === true;
    await prisma.systemconfig.upsert({
      where: { key: 'backup_reminder_enabled' },
      update: { value: enabled ? 'true' : 'false' },
      create: { id: uuidv4(), key: 'backup_reminder_enabled', value: enabled ? 'true' : 'false', updatedAt: new Date() },
    });
    res.json({ success: true, enabled });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// The old placeholder backup routes (backup configs, restore points, disaster-recovery plans) were removed: they
// returned stored rows and never ran a real backup or restore. Real backups are /run, /list, /download-file/:id above;
// restoring is done by hand from the dump (see docs/DEPLOYMENT.md).

// Announcements API

// ==================== MEMBERSHIP CONFIG ====================

// Tiers created on a fresh database. Only facts published by MISA (frontend/src/content/membership.json) are used:
// no benefits are invented here. Administrators add or change benefits and prices in Settings > Tiers; an existing
// row is never overwritten.
const DEFAULT_TIERS = [
  { tier: 'bronze', name: 'Bronze', price: 200, billingPeriod: 'yearly', features: JSON.stringify(['Under 5 years’ experience with MISA Zambia']) },
  { tier: 'silver', name: 'Silver', price: 300, billingPeriod: 'yearly', features: JSON.stringify(['5–9 years’ experience with MISA Zambia']) },
  { tier: 'gold',   name: 'Gold',   price: 500, billingPeriod: 'yearly', features: JSON.stringify(['More than 10 years’ experience with MISA Zambia']) },
  { tier: 'student', name: 'Student', price: 100, billingPeriod: 'yearly', features: JSON.stringify(['For journalism and media studies students', 'Endorsement from your institution required']) },
  { tier: 'institutional', name: 'Institutional', price: 2000, billingPeriod: 'yearly', features: JSON.stringify(['For media houses: radio stations, newspapers and online publishers', 'State-owned media houses are not eligible']) },
  { tier: 'associate', name: 'Associate', price: 100, billingPeriod: 'yearly', features: JSON.stringify(['For media training institutions, journalists’ associations and organisations that share MISA Zambia’s values', 'Half the fee of the category applied for']) },
];

async function ensureDefaultTiers() {
  for (const t of DEFAULT_TIERS) {
    await (prisma as any).membershipconfig.upsert({
      where: { tier: t.tier },
      update: {},
      create: { id: uuidv4(), ...t, updatedAt: new Date() }
    });
  }
}
ensureDefaultTiers();

// GET all membership tiers config (public)
// Certificate signatory configuration
app.get('/api/config/certificate', async (_req, res) => {
  try {
    const rows = await prisma.systemconfig.findMany({ where: { key: { startsWith: 'cert_' } } });
    const cfg: Record<string, string> = {};
    for (const r of rows) cfg[r.key] = r.value;
    res.json({
      signatory1Name:   cfg['cert_signatory_1_name']   || 'Austin Kayanda',
      signatory1Title:  cfg['cert_signatory_1_title']  || 'National Director',
      signatory1Script: cfg['cert_signatory_1_script'] || 'Kayanda',
      signatory2Name:   cfg['cert_signatory_2_name']   || 'Dyson Goma',
      signatory2Title:  cfg['cert_signatory_2_title']  || 'Chairperson-Membership Committee',
      signatory2Script: cfg['cert_signatory_2_script'] || 'Dyson Goma',
    });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.put('/api/config/certificate', requireAdmin, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const admin = (req as any).user;
    const map: Record<string, string> = {
      signatory1Name:   'cert_signatory_1_name',
      signatory1Title:  'cert_signatory_1_title',
      signatory1Script: 'cert_signatory_1_script',
      signatory2Name:   'cert_signatory_2_name',
      signatory2Title:  'cert_signatory_2_title',
      signatory2Script: 'cert_signatory_2_script',
    };
    const updates: Array<Promise<unknown>> = [];
    for (const [field, key] of Object.entries(map)) {
      if (typeof req.body[field] === 'string') {
        updates.push(prisma.systemconfig.upsert({
          where: { key },
          update: { value: req.body[field], updatedBy: admin?.id || null },
          create: { id: uuidv4(), key, value: req.body[field], updatedAt: new Date(), updatedBy: admin?.id || null },
        }));
      }
    }
    await Promise.all(updates);
    await logAction({
      action: 'config.certificate.updated',
      category: 'system',
      userId: admin?.id || 'system',
      userName: 'Administrator',
      userEmail: admin?.email || '',
      userRole: 'admin',
      description: 'Certificate signatories updated',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      severity: 'info',
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// ─── Your data: self-service export and deletion ─────────────────────────────────────────────────────
// Members can download everything held about them and can delete their account. Deleting removes the personal details
// and the uploaded documents; payment and subscription rows are kept (without personal details) because MISA must keep
// financial records. Admin accounts cannot be deleted here.
const PERSONAL_EXPORT_HIDDEN = ['password', 'resetToken', 'resetTokenExpiry', 'tokenValidAfter', 'lastReminderAt'];

app.get('/api/me/export', authenticateToken, async (req, res) => {
  try {
    const id = (req as any).user.id as string;
    const u = await prisma.user.findUnique({
      where: { id },
      include: {
        applications: true,
        documents: true,
        subscriptions: true,
        payments: true,
        announcementsReceived: { include: { announcement: { select: { title: true, content: true, createdAt: true } } } },
        auditLogs: { select: { action: true, description: true, timestamp: true, ipAddress: true }, orderBy: { timestamp: 'desc' }, take: 500 },
      },
    });
    if (!u) return res.status(404).json({ error: 'Account not found' });
    const profile: Record<string, unknown> = { ...u };
    for (const k of PERSONAL_EXPORT_HIDDEN) delete profile[k];
    await logAction({ action: 'account.exported', category: 'user', userId: id, userName: `${u.firstName} ${u.lastName}`, userEmail: u.email, userRole: u.role, description: 'Member downloaded a copy of their data', ipAddress: req.ip, userAgent: req.get('user-agent') || undefined });
    res.setHeader('Content-Disposition', `attachment; filename="misa-my-data-${new Date().toISOString().slice(0, 10)}.json"`);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ exportedAt: new Date().toISOString(), notice: 'This file holds the personal data MISA Zambia stores about you. Uploaded document files are not included; they can be requested from MISA.', data: profile });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.delete('/api/me', authenticateToken, loginLimiter, async (req, res) => {
  try {
    const id = (req as any).user.id as string;
    const password = String(req.body?.password ?? '');
    const u = await prisma.user.findUnique({ where: { id }, include: { documents: { select: { fileName: true } }, applications: { select: { id: true } } } });
    if (!u) return res.status(404).json({ error: 'Account not found' });
    if (u.role === 'admin') return res.status(403).json({ error: 'Admin accounts cannot be deleted here. Ask another admin.' });
    if (!u.password || !(await bcrypt.compare(password, u.password))) return res.status(400).json({ error: 'Your password is not correct.' });

    const name = `${u.firstName} ${u.lastName}`.trim() || 'Member';
    const appIds = u.applications.map((a) => a.id);
    const files = u.documents.map((d) => d.fileName).filter(Boolean) as string[];
    const now = new Date();
    await prisma.$transaction([
      prisma.document.deleteMany({ where: { OR: [{ userId: id }, ...(appIds.length ? [{ applicationId: { in: appIds } }] : [])] } }),
      prisma.registrationapplication.deleteMany({ where: { userId: id } }),
      prisma.announcementrecipient.deleteMany({ where: { userId: id } }),
      prisma.auditlog.updateMany({ where: { userId: id }, data: { userName: 'Deleted member', userEmail: 'deleted' } }),
      prisma.user.update({
        where: { id },
        data: {
          email: `deleted-${id}@deleted.invalid`, password: null, firstName: 'Deleted', lastName: 'Member',
          membershipStatus: 'inactive', registrationStatus: 'deleted', tokenValidAfter: now,
          resetToken: null, resetTokenExpiry: null, avatar: null, phone: null, address: null, city: null, province: null, district: null,
          country: null, postalCode: null, dateOfBirth: null, organization: null, jobTitle: null, bio: null, rejectionReason: null,
          preferredCommunication: null, consentDataProcessing: null, consentCommunication: null, paymentMethod: null, paymentReference: null,
          reviewerName: null, previousMemberNumber: null, gender: null, nrcNumber: null, professionalQualifications: null, currentEmployer: null,
          employerAddress: null, dutyStation: null, areasOfSpecialization: null, supervisorName: null, supervisorPosition: null, supervisorPhone: null,
          supervisorLandline: null, supervisorEmail: null, employmentStatus: null, emergencyContactName: null, emergencyContactPhone: null,
          dateOfEstablishment: null, location: null, areaOfCoverage: null, languagesUsed: null, ownership: null, organizationType: null,
          postalAddress: null, landline: null, fax: null, contactPerson: null, contactPersonPosition: null, registrationNumber: null, website: null,
          socialMediaHandles: null, secondaryContactName: null, secondaryContactPhone: null, secondaryContactEmail: null, mediaPlatformType: null, numberOfStaff: null,
        },
      }),
    ]);
    for (const f of files) fs.promises.unlink(path.join(uploadsDir, path.basename(f))).catch(() => {});
    await logAction({ action: 'account.deleted', category: 'user', userId: id, userName: 'Deleted member', userEmail: 'deleted', userRole: u.role, description: 'Member deleted their own account', ipAddress: req.ip, userAgent: req.get('user-agent') || undefined });
    const mail = accountDeletedEmail(name);
    sendEmail(u.email, mail.subject, mail.html).catch(() => {});
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// ─── Staff (admin and finance) two-factor sign-in: set up, turn on, turn off ─────────────────────────────────────────────
app.get('/api/auth/2fa/status', requireStaff, async (req, res) => {
  try {
    const u = await prisma.user.findUnique({ where: { id: (req as any).user.id }, select: { totpEnabled: true, totpRecoveryCodes: true } });
    let remaining = 0;
    try { remaining = u?.totpRecoveryCodes ? (JSON.parse(u.totpRecoveryCodes) as string[]).length : 0; } catch { /* ignore */ }
    res.json({ enabled: !!u?.totpEnabled, recoveryCodesLeft: u?.totpEnabled ? remaining : 0 });
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});

// Step 1: create a secret (not active yet) and return it for the authenticator app.
app.post('/api/auth/2fa/setup', requireStaff, async (req, res) => {
  try {
    const id = (req as any).user.id as string;
    const u = await prisma.user.findUnique({ where: { id } });
    if (!u) return res.status(404).json({ error: 'Account not found' });
    if (u.totpEnabled) return res.status(400).json({ error: 'Two-factor sign-in is already on. Turn it off first to set it up again.' });
    const secret = generateTotpSecret();
    await prisma.user.update({ where: { id }, data: { totpSecret: encryptSecret(secret, TOTP_KEY), totpEnabled: false, totpRecoveryCodes: null } });
    res.json({ secret, otpauthUri: otpauthUri('MISA Zambia', u.email, secret) });
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});

// Step 2: prove the app works by entering a code; only then is it switched on. Recovery codes are shown once.
app.post('/api/auth/2fa/enable', requireStaff, loginLimiter, async (req, res) => {
  try {
    const id = (req as any).user.id as string;
    const u = await prisma.user.findUnique({ where: { id } });
    if (!u || !u.totpSecret) return res.status(400).json({ error: 'Start the set-up first.' });
    if (u.totpEnabled) return res.status(400).json({ error: 'Two-factor sign-in is already on.' });
    if (!verifyTotp(decryptSecret(u.totpSecret, TOTP_KEY), String(req.body?.code ?? ''))) {
      return res.status(400).json({ error: 'That code is not correct. Check your phone clock is automatic and try the newest code.' });
    }
    const codes = generateRecoveryCodes(8);
    await prisma.user.update({ where: { id }, data: { totpEnabled: true, totpRecoveryCodes: JSON.stringify(codes.hashes) } });
    await logAction({ action: 'auth.2fa.enabled', category: 'auth', userId: id, userName: `${u.firstName} ${u.lastName}`, userEmail: u.email, userRole: u.role, description: 'Two-factor sign-in turned on', ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'info' });
    res.json({ recoveryCodes: codes.plain });
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});

app.post('/api/auth/2fa/disable', requireStaff, loginLimiter, async (req, res) => {
  try {
    const id = (req as any).user.id as string;
    const u = await prisma.user.findUnique({ where: { id } });
    if (!u || !u.totpEnabled || !u.totpSecret) return res.status(400).json({ error: 'Two-factor sign-in is not on.' });
    if (twoFactorRequiredFor(await getOrgSettings(), u.role)) return res.status(409).json({ error: 'MISA requires two-step sign-in for your role, so it cannot be turned off. An administrator can reset it with npm run reset-2fa if you lose your phone.' });
    const passwordOk = !!u.password && (await bcrypt.compare(String(req.body?.password ?? ''), u.password));
    let codeOk = false;
    try { codeOk = verifyTotp(decryptSecret(u.totpSecret, TOTP_KEY), String(req.body?.code ?? '')); } catch { /* unreadable secret */ }
    if (!passwordOk || !codeOk) return res.status(400).json({ error: 'Your password or code is not correct.' });
    await prisma.user.update({ where: { id }, data: { totpEnabled: false, totpSecret: null, totpRecoveryCodes: null } });
    await logAction({ action: 'auth.2fa.disabled', category: 'auth', userId: id, userName: `${u.firstName} ${u.lastName}`, userEmail: u.email, userRole: u.role, description: 'Two-factor sign-in turned off', ipAddress: req.ip, userAgent: req.headers['user-agent'], severity: 'warning' });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: publicError(err) }); }
});

// Liveness check for uptime monitors and the load balancer. Public on purpose: it returns no data, only whether the API
// process is up and the database answers.
app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'database unavailable' });
  }
});

app.get('/api/membership-config', async (_req, res) => {
  try {
    const tiers = await (prisma as any).membershipconfig.findMany({ orderBy: { price: 'asc' } });
    const result = tiers.map((t: any) => ({ ...t, features: JSON.parse(t.features) }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch membership config' });
  }
});

// PUT update a tier (admin only)
app.put('/api/membership-config/:tier', requireAdmin, async (req: any, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { tier } = req.params;
    const { name, price, billingPeriod, features, isActive } = req.body;
    const updated = await (prisma as any).membershipconfig.update({
      where: { tier },
      data: {
        ...(name !== undefined && { name }),
        ...(price !== undefined && { price: parseFloat(price) }),
        ...(billingPeriod !== undefined && { billingPeriod }),
        ...(features !== undefined && { features: JSON.stringify(features) }),
        ...(isActive !== undefined && { isActive }),
        updatedAt: new Date(),
        updatedBy: req.user.id
      }
    });
    res.json({ ...updated, features: JSON.parse(updated.features) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update tier' });
  }
});

// POST add new tier (admin only)
app.post('/api/membership-config', requireAdmin, async (req: any, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    const { tier, name, price, billingPeriod, features } = req.body;
    if (!tier || !name || price === undefined) return res.status(400).json({ error: 'tier, name and price are required' });
    const created = await (prisma as any).membershipconfig.create({
      data: { id: uuidv4(), tier, name, price: parseFloat(price), billingPeriod: billingPeriod || 'yearly', features: JSON.stringify(features || []), updatedAt: new Date(), updatedBy: req.user.id }
    });
    res.json({ ...created, features: JSON.parse(created.features) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create tier' });
  }
});

// DELETE a tier (admin only)
app.delete('/api/membership-config/:tier', requireAdmin, async (req: any, res) => {
  try {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
    await (prisma as any).membershipconfig.delete({ where: { tier: req.params.tier } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete tier' });
  }
});

app.get('/api/announcements', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const target = requester?.role === 'admin' ? req.query.target : undefined;
    // Members only ever see announcements addressed to them; admins may look up any member's view.
    const userId = requester?.role === 'admin' ? req.query.userId : requester?.id;
    
    let filter: Prisma.announcementWhereInput = {};
    
    if (userId) {
      // For a specific user, show announcements that are:
      // 1. Sent to 'all'
      // 2. Sent to their specific category (individual/institutional)
      // 3. Specifically targeted to them via announcementrecipient
      const user = await prisma.user.findUnique({
        where: { id: String(userId) },
        select: { membershipCategory: true, membershipTier: true, membershipStatus: true }
      });

      const isActiveMember = user?.membershipStatus === 'active';
      const broadcastTargets: string[] = [];
      if (isActiveMember) {
        broadcastTargets.push('all');
        if (user?.membershipCategory) broadcastTargets.push(user.membershipCategory);
        if (user?.membershipTier === 'student') broadcastTargets.push('student');
      }
      filter = {
        OR: [
          ...(broadcastTargets.length ? [{ target: { in: broadcastTargets } }] : []),
          { recipients: { some: { userId: String(userId) } } }
        ]
      };
    } else if (target) {
      filter = { target: String(target) };
    }
    
    const announcements = await prisma.announcement.findMany({
      where: filter,
      orderBy: { createdAt: 'desc' },
      include: {
        sender: {
          select: { firstName: true, lastName: true, avatar: true }
        }
      }
    });
    res.json(announcements);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/announcements', requireAdmin, async (req, res) => {
  try {
    const { title, content, target, senderId, recipientIds } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const announcementId = uuidv4();
    const newAnnouncement = await prisma.announcement.create({
      data: {
        id: announcementId,
        title,
        content,
        target: target || 'all',
        senderId: senderId || null,
        ...(target === 'custom' && recipientIds && Array.isArray(recipientIds) ? {
          recipients: {
            create: recipientIds.map((uid: string) => ({
              id: uuidv4(),
              userId: uid
            }))
          }
        } : {})
      },
      include: {
        recipients: true
      }
    });

    // Email the targeted audience. Only people who ticked "I agree to receive communications" are e-mailed;
    // everyone targeted still sees the announcement inside the dashboard. Sending is non-blocking and is skipped
    // when SMTP is not configured.
    let emailed = 0;
    let skippedNoConsent = 0;
    try {
      const select = { email: true, firstName: true, lastName: true, consentCommunication: true, applications: { select: { consentCommunication: true } } } as const;
      let where: any = null;
      if (target === 'custom' && Array.isArray(recipientIds) && recipientIds.length) where = { id: { in: recipientIds } };
      else if (target === 'all') where = { membershipStatus: 'active', role: 'member' };
      else if (target === 'student') where = { membershipStatus: 'active', role: 'member', membershipTier: 'student' };
      else if (target === 'individual' || target === 'institutional') where = { membershipStatus: 'active', role: 'member', membershipCategory: target };
      const audience = where ? await prisma.user.findMany({ where, select }) : [];
      for (const m of audience) {
        // Consent is stored on the profile and on each application the member submitted; either one counts.
        const consented = m.consentCommunication === true || m.applications.some((a) => a.consentCommunication === true);
        if (!consented) { skippedNoConsent++; continue; }
        if (m.email) {
          const e = announcementEmail(`${m.firstName} ${m.lastName}`, title, content);
          sendEmail(m.email, e.subject, e.html).catch(() => {});
          emailed++;
        }
      }
    } catch (mailErr) {
      console.error('[announcement] email dispatch error (non-blocking):', mailErr);
    }

    res.json({ ...newAnnouncement, emailed, skippedNoConsent });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.delete('/api/announcements/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.announcement.delete({
      where: { id: req.params.id }
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// Audit Logs API
app.get(['/api/audit', '/api/audit-logs'], requireAdmin, async (req, res) => {
  try {
    const { category, severity, search, startDate, endDate, userId, limit = 100 } = req.query;
    const paging = readPageRequest(req.query as Record<string, unknown>);
    
    const filter: Prisma.auditlogWhereInput = {};
    if (category && category !== 'all') filter.category = String(category);
    if (severity && severity !== 'all') filter.severity = String(severity);
    if (userId) filter.userId = String(userId);
    
    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.gte = new Date(String(startDate));
      // A date-only end ("2026-12-10") includes the whole of that day.
      if (endDate) filter.timestamp.lte = endOfDayIfDateOnly(String(endDate));
    }
    
    if (search) {
      filter.OR = [
        { description: { contains: String(search) } },
        { userName: { contains: String(search) } },
        { userEmail: { contains: String(search) } },
        { targetName: { contains: String(search) } }
      ];
    }
    
    if (paging) {
      const total = await prisma.auditlog.count({ where: filter });
      const { skip, pageSize } = clampPage(paging, total);
      const items = await prisma.auditlog.findMany({ where: filter, orderBy: [{ timestamp: 'desc' }, { id: 'desc' }], skip, take: pageSize });
      return res.json(pageResult(items, total, paging));
    }
    const parsedLimit = Number.parseInt(String(limit), 10);
    const logs = await prisma.auditlog.findMany({
      where: filter,
      orderBy: { timestamp: 'desc' },
      take: Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 10000) : 100
    });
    
    res.json(logs);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.post('/api/audit', requireAdmin, async (req, res) => {
  try {
    const { 
      action, category, userId, userName, userEmail, userRole, 
      targetId, targetType, targetName, description, 
      ipAddress, userAgent, metadata, severity 
    } = req.body;
    
    if (!action || !category || !description) {
      return res.status(400).json({ error: 'Missing required audit log fields' });
    }
    
    const log = await prisma.auditlog.create({
      data: {
        id: uuidv4(),
        action,
        category,
        userId: actorOf(req).userId,
        userName: actorOf(req).userName,
        userEmail: actorOf(req).userEmail,
        userRole: 'admin',
        targetId,
        targetType,
        targetName,
        description,
        ipAddress: ipAddress || req.ip,
        userAgent: userAgent || req.get('user-agent'),
        metadata: metadata || {},
        severity: severity || 'info',
        timestamp: new Date()
      }
    });
    
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

app.get('/api/audit/summary', requireAdmin, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const filter: Prisma.auditlogWhereInput = {};
    
    if (startDate || endDate) {
      filter.timestamp = {};
      if (startDate) filter.timestamp.gte = new Date(String(startDate));
      // A date-only end ("2026-12-10") includes the whole of that day.
      if (endDate) filter.timestamp.lte = endOfDayIfDateOnly(String(endDate));
    }
    
    const logs = await prisma.auditlog.findMany({ where: filter });
    
    const actionsByCategory: Record<string, number> = {};
    const actionsByAction: Record<string, number> = {};
    const userActionCounts = new Map<string, { name: string; count: number }>();
    
    logs.forEach(log => {
      actionsByCategory[log.category] = (actionsByCategory[log.category] || 0) + 1;
      actionsByAction[log.action] = (actionsByAction[log.action] || 0) + 1;
      
      const userKey = log.userId || 'system';
      if (!userActionCounts.has(userKey)) {
        userActionCounts.set(userKey, { name: log.userName, count: 0 });
      }
      userActionCounts.get(userKey)!.count++;
    });
    
    const topUsers = Array.from(userActionCounts.entries())
      .map(([userId, data]) => ({
        userId,
        userName: data.name,
        actionCount: data.count
      }))
      .sort((a, b) => b.actionCount - a.actionCount)
      .slice(0, 10);
      
    res.json({
      totalActions: logs.length,
      uniqueUsers: userActionCounts.size,
      actionsByCategory,
      actionsByAction,
      topUsers,
      period: { start: startDate, end: endDate }
    });
  } catch (err) {
    res.status(500).json({ error: publicError(err) });
  }
});

// The audit trail is a record of who did what, so it must not be erasable, even by an admin.
// The UI button was removed earlier; this closes the API too (a call with no filter used to
// delete every log in one request). Old entries can be archived directly from the database.
app.delete('/api/audit', requireAdmin, (_req, res) => {
  res.status(403).json({ error: 'Audit logs cannot be deleted.' });
});

// ─── Renewal reminder emails ─────────────────────────────────────────────────────────────────
// Once a day: a member gets ONE email when their membership has 30 days or less left, and one more at
// 7 days or less. `renewalReminderStage` on the subscription remembers what was sent, so restarting the
// server never repeats an email. Skipped when email is not configured, and for members who already renewed.
// Reminder schedule (MISA, 10 Dec 2026): one reminder 7 days before the end date, and one "expired" e-mail on the day
// a membership lapses without a renewal. renewalReminderStage on the subscription records what was sent:
// 0 = nothing, 1 = (old 30-day reminder, no longer sent), 2 = 7-day reminder, 3 = expired notice.
// A renewal resets it to 0 (paymentService.applyPaymentToMembership).
// The schedule comes from Organisation settings (default: 7 days before + expired notice). See reminderStages().
const EXPIRED_STAGE = 3;
const EXPIRED_NOTICE_WINDOW_DAYS = 7; // never e-mail about memberships that ended long ago (e.g. a restored database)

// Claim, then send: the stage is raised atomically BEFORE the e-mail goes out, so two runs (or two servers) can never
// send the same reminder twice. If sending fails the claim is undone and the next daily run tries again.
const sendSubscriptionNotice = async (
  sub: { id: string; renewalReminderStage: number; user: { email: string } },
  stage: number,
  mail: { subject: string; html: string },
): Promise<boolean> => {
  const claimed = await prisma.subscription.updateMany({ where: { id: sub.id, renewalReminderStage: { lt: stage } }, data: { renewalReminderStage: stage } });
  if (claimed.count === 0) return false;
  const r = await sendEmail(sub.user.email, mail.subject, mail.html);
  if (!r.sent) {
    await prisma.subscription.updateMany({ where: { id: sub.id, renewalReminderStage: stage }, data: { renewalReminderStage: sub.renewalReminderStage } });
    return false;
  }
  return true;
};

const runRenewalReminders = async () => {
  if (!isEmailConfigured()) return;
  try {
    let sent = 0;
    const DAY = 24 * 60 * 60 * 1000;
    const hasLaterMembership = async (userId: string, endDate: Date) => !!(await prisma.subscription.findFirst({
      where: { userId, status: 'active', endDate: { gt: endDate } },
      select: { id: true },
    }));

    const org = await getOrgSettings();
    for (const { stage, days } of reminderStages(org)) {
      const now = new Date();
      const due = await prisma.subscription.findMany({
        where: {
          status: 'active',
          endDate: { gt: now, lte: new Date(now.getTime() + days * DAY) },
          renewalReminderStage: { lt: stage },
        },
        include: { user: { select: { firstName: true, lastName: true, email: true, membershipStatus: true } } },
        take: 100,
      });
      for (const sub of due) {
        if (sub.user.membershipStatus === 'suspended') continue;
        // Already renewed? A later active subscription means there is nothing to remind about.
        if (await hasLaterMembership(sub.userId, sub.endDate)) {
          await prisma.subscription.updateMany({ where: { id: sub.id, renewalReminderStage: { lt: stage } }, data: { renewalReminderStage: stage } });
          continue;
        }
        const daysLeft = Math.max(1, Math.ceil((sub.endDate.getTime() - now.getTime()) / DAY));
        const e = renewalReminderEmail(`${sub.user.firstName} ${sub.user.lastName}`, daysLeft, sub.endDate, `${APP_BASE_URL}/dashboard?tab=subscription`);
        if (await sendSubscriptionNotice(sub, stage, e)) sent++;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }

    // Expired notice: memberships that ended in the last few days and were not renewed.
    const now = new Date();
    const lapsed = !org.sendExpiredNotice ? [] : await prisma.subscription.findMany({
      where: {
        status: { in: ['active', 'expired'] },
        endDate: { lte: now, gt: new Date(now.getTime() - EXPIRED_NOTICE_WINDOW_DAYS * DAY) },
        renewalReminderStage: { lt: EXPIRED_STAGE },
      },
      include: { user: { select: { firstName: true, lastName: true, email: true, membershipStatus: true } } },
      take: 100,
    });
    for (const sub of lapsed) {
      if (sub.user.membershipStatus === 'suspended') continue;
      if (await hasLaterMembership(sub.userId, sub.endDate)) {
        await prisma.subscription.updateMany({ where: { id: sub.id, renewalReminderStage: { lt: EXPIRED_STAGE } }, data: { renewalReminderStage: EXPIRED_STAGE } });
        continue;
      }
      const e = membershipExpiredEmail(`${sub.user.firstName} ${sub.user.lastName}`, sub.endDate, `${APP_BASE_URL}/dashboard?tab=subscription`);
      if (await sendSubscriptionNotice(sub, EXPIRED_STAGE, e)) sent++;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (sent) console.log(`[renewal-reminders] sent ${sent} email(s)`);
  } catch (err) {
    console.error('[renewal-reminders] failed:', err);
  }
};

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Last resort: never send stack traces or internals to the browser.
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  const e = err as { type?: string };
  if (e?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed request body' });
  if (e?.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  console.error('[unhandled]', err);
  return res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
  setTimeout(runRenewalReminders, 60 * 1000);                 // shortly after start-up
  setInterval(runRenewalReminders, 24 * 60 * 60 * 1000);      // then daily
});

