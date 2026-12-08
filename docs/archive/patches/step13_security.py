#!/usr/bin/env python3
"""Step 13: security hardening (see docs/SECURITY.md for the audit report).
Run from the project root. AFTER running:  cd server && npx prisma db push && npx tsc --noEmit
Every anchor must match; on any mismatch that file is left untouched and the script stops."""
import os, re, sys, json

def load(p): return open(p, encoding='utf-8').read()
def save(p, s): open(p, 'w', encoding='utf-8').write(s)

def edit(path, pairs):
    s = load(path)
    for item in pairs:
        label, old, new = item[0], item[1], item[2]
        want = item[3] if len(item) > 3 else 1
        n = s.count(old)
        if n != want:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected {want}). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    save(path, s)

def between(path, label, start, end, new_text):
    s = load(path)
    if s.count(start) != 1 or s.count(end) != 1 or s.index(end) < s.index(start):
        print(f"[FAIL] {path}: '{label}' start/end markers not found exactly once. Nothing written to this file."); sys.exit(1)
    a = s.index(start); b = s.index(end) + len(end)
    save(path, s[:a] + new_text + s[b:]); print(f"[OK]   {path}: {label}")

def rsub(path, label, pattern, repl, minimum=1):
    s = load(path)
    s2, n = re.subn(pattern, repl, s)
    if n < minimum:
        print(f"[FAIL] {path}: '{label}' matched {n}x (expected at least {minimum}). Nothing written."); sys.exit(1)
    save(path, s2); print(f"[OK]   {path}: {label} ({n} place{'s' if n != 1 else ''})")

SV = 'server/src/server.ts'

# ══ 1. BASELINE: CORS, headers, body limit, rate limits, safe errors ═══════════════════════════════
edit(SV, [
("CORS limited to the site itself, security headers, 1 MB body limit, safe error helper, audit actor helper",
r"""app.use(cors());
app.use(express.json());
""",
r"""// ─── Security baseline ───────────────────────────────────────────────────────────────────────────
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
"""),

("extra rate limiters (password flows, uploads) and a general API limit",
r"""const paymentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: 'Too many payment requests. Please wait a moment.' },
  standardHeaders: true,
  legacyHeaders: false,
});
""",
r"""const paymentLimiter = rateLimit({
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
"""),
])

# ══ 2. AUTHENTICATION: verified tokens, live role, revocation, hashed reset tokens ═════════════════
between(SV, "authenticateToken/requireAdmin rewritten: issuer/audience/algorithm checked, role read live from the database, tokens die on password reset, optional admin network allow-list",
r"""// Authentication middleware
const authenticateToken = """,
r"""      res.status(403).json({ error: 'Admin access required' });
      return;
    }
    next();
  });
};
""",
r"""// ─── Authentication ──────────────────────────────────────────────────────────────────────────────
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

type SessionUser = { id: string; email: string; role: string; membershipStatus: string };

// Checks signature, issuer, audience and expiry, then that the account still exists and that the token was
// issued after the last password reset. The role comes from the database on every request, so removing
// someone's admin rights (or deleting them) takes effect at once instead of when their token expires.
const verifySession = async (token: string): Promise<SessionUser | null> => {
  try {
    const payload = jwt.verify(token, JWT_SECRET, JWT_VERIFY_OPTIONS) as jwt.JwtPayload;
    if (!payload?.id) return null;
    const account = await prisma.user.findUnique({
      where: { id: String(payload.id) },
      select: { id: true, email: true, role: true, membershipStatus: true, tokenValidAfter: true },
    });
    if (!account) return null;
    if (account.tokenValidAfter && (payload.iat || 0) * 1000 < account.tokenValidAfter.getTime()) return null;
    return { id: account.id, email: account.email, role: account.role, membershipStatus: account.membershipStatus };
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
""")

rsub(SV, "tokens signed with issuer/audience/algorithm and a shorter life (12h)", r"\{ expiresIn: '24h' \}", "JWT_SIGN_OPTIONS", 1)
rsub(SV, "bcrypt cost 10 -> 12 for new passwords", r"(bcrypt\.hash\([^;\n]*?), 10\)", r"\1, 12)", 1)

edit(SV, [
("reset/invite tokens stored hashed (invite + forgot-password)",
 r"data: { resetToken: token, resetTokenExpiry: expiry } });",
 r"data: { resetToken: hashToken(token), resetTokenExpiry: expiry } });", 2),
("reset lookup by hash", r"findFirst({ where: { resetToken: String(token) } })", r"findFirst({ where: { resetToken: hashToken(String(token)) } })"),
("a password reset signs every old session out",
 r"data: { password: hashed, resetToken: null, resetTokenExpiry: null },",
 r"data: { password: hashed, resetToken: null, resetTokenExpiry: null, tokenValidAfter: new Date() },"),
("forgot-password rate limited", r"app.post('/api/auth/forgot-password', async (req, res) => {", r"app.post('/api/auth/forgot-password', authFlowLimiter, async (req, res) => {"),
("reset-password rate limited", r"app.post('/api/auth/reset-password', setOrResetPassword);", r"app.post('/api/auth/reset-password', authFlowLimiter, setOrResetPassword);"),
("set-password rate limited", r"app.post('/api/auth/set-password', setOrResetPassword);", r"app.post('/api/auth/set-password', authFlowLimiter, setOrResetPassword);"),
("login: normalised email, equal-time answer for unknown emails",
 r"""    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }""",
 r"""    const user = await prisma.user.findUnique({ where: { email: String(email).toLowerCase().trim() } });
    if (!user) {
      await bcrypt.compare(String(password), DUMMY_PASSWORD_HASH);
      return res.status(401).json({ error: 'Invalid credentials' });
    }"""),
("login: optional admin network allow-list",
 r"""    // Update last login
    const loginTime = new Date();""",
 r"""    if (user.role === 'admin' && !adminNetworkAllowed(req)) {
      return res.status(403).json({ error: 'Admin sign-in is not allowed from this network.' });
    }

    // Update last login
    const loginTime = new Date();"""),
])

# ══ 3. AUTHORISATION: privilege escalation and data-exposure fixes ═════════════════════════════════
edit(SV, [
("CRITICAL: POST /api/members was open to ANY logged-in member and accepted a 'role' field (anyone could mint an admin). Now admin-only, no role",
 r"app.post('/api/members', authenticateToken, async (req, res) => {", r"app.post('/api/members', requireAdmin, async (req, res) => {"),
("no 'role' in the admin-created member fields",
 r"""'preferredCommunication', 'avatar', 'membershipCategory', 'isAssociate', 'role',
] as const;""",
 r"""'preferredCommunication', 'avatar', 'membershipCategory', 'isAssociate',
] as const;"""),
("DELETE /api/documents/:id: owner or admin only (any member could delete any document)",
 r"""    if (!doc) return res.status(404).json({ error: 'Document not found' });
    const filePath = path.join(uploadsDir, doc.fileName);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);""",
 r"""    if (!doc) return res.status(404).json({ error: 'Document not found' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    if (requester?.role !== 'admin' && doc.userId !== requester?.id) {
      return res.status(403).json({ error: 'You can only delete your own documents' });
    }
    const filePath = path.join(uploadsDir, path.basename(doc.fileName));
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);"""),
("subscriptions/current: members may only read their own (it returned any member's payments)",
 r"""    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    let subscription = activeSubscription;""",
 r"""    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asker = (req as any).user;
    if (asker?.role !== 'admin' && String(userId) !== String(asker?.id)) {
      return res.status(403).json({ error: 'You can only view your own membership' });
    }

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    let subscription = activeSubscription;"""),
("certificates/current: members may only read (and trigger) their own",
 r"""    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    if (!activeSubscription) return res.json(null);""",
 r"""    const { userId } = req.query;
    if (!userId) return res.status(400).json({ error: 'User ID is required' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asker = (req as any).user;
    if (asker?.role !== 'admin' && String(userId) !== String(asker?.id)) {
      return res.status(403).json({ error: 'You can only view your own certificate' });
    }

    const { activeSubscription } = await syncMembershipAccessState(String(userId));
    if (!activeSubscription) return res.json(null);"""),
("announcements: was public (anyone could read every announcement); now sign-in required and members only see their own audience",
 r"""app.get('/api/announcements', async (req, res) => {
  try {
    const { target, userId } = req.query;""",
 r"""app.get('/api/announcements', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const target = requester?.role === 'admin' ? req.query.target : undefined;
    // Members only ever see announcements addressed to them; admins may look up any member's view.
    const userId = requester?.role === 'admin' ? req.query.userId : requester?.id;"""),
("POST /api/audit: who did it comes from the login token, not from the request body (the audit trail could be forged)",
 r"""    if (!action || !category || !userId || !description) {""",
 r"""    if (!action || !category || !description) {"""),
("POST /api/audit: stored identity is the real admin",
 r"""        userId,
        userName,
        userEmail,
        userRole,
        targetId,""",
 r"""        userId: actorOf(req).userId,
        userName: actorOf(req).userName,
        userEmail: actorOf(req).userEmail,
        userRole: 'admin',
        targetId,"""),
])
rsub(SV, "audit entries: actor id from the token (not req.body.adminId)", r"userId: req\.body\.adminId \|\| 'system'", "userId: actorOf(req).userId", 1)
rsub(SV, "audit entries: actor name from the token", r"userName: req\.body\.adminName \|\| 'System'", "userName: actorOf(req).userName", 1)
rsub(SV, "audit entries: actor email from the token", r"userEmail: req\.body\.adminEmail \|\| '[^']*'", "userEmail: actorOf(req).userEmail", 1)

# ══ 4. DOCUMENTS: short-lived links (no session token in URLs), real file-type check, safe names ═════
edit(SV, [
("upload: random server-generated filenames (the original name was embedded in the stored name)",
 r"""  filename: (_req, file, cb) => cb(null, `${Date.now()}_${file.originalname.replace(/\s/g, '_')}`),""",
 r"""  filename: (_req, file, cb) => {
    // Generated here, never taken from the upload: no path tricks, no odd characters, nothing guessable.
    // The original name is kept only as display text in the database.
    const ext = file.mimetype === 'application/pdf' ? '.pdf' : file.mimetype === 'image/png' ? '.png' : '.jpg';
    cb(null, `${Date.now()}_${crypto.randomBytes(12).toString('hex')}${ext}`);
  },"""),
("upload: check the file's real first bytes (the declared type is supplied by the browser and can be faked)",
 r"""const ALLOWED_UPLOAD_MIME = ['application/pdf', 'image/png', 'image/jpeg'];
""",
 r"""const ALLOWED_UPLOAD_MIME = ['application/pdf', 'image/png', 'image/jpeg'];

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
"""),
])
between(SV, "upload route: rate limit, real file-type check, rejected uploads are deleted (they used to pile up on disk), name length-limited",
 r"""app.post('/api/documents/upload', authenticateToken, handleDocumentUpload, async (req, res) => {""",
 r"""    const fileSize = req.file.size;""",
 r"""app.post('/api/documents/upload', authenticateToken, uploadLimiter, handleDocumentUpload, async (req, res) => {
  const discard = () => { try { if (req.file) fs.unlinkSync(req.file.path); } catch { /* already gone */ } };
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided' });
    if (!fileLooksLike(req.file.path, req.file.mimetype)) {
      discard();
      return res.status(400).json({ error: 'That file is not a valid PDF, PNG or JPEG.' });
    }
    const { userId, applicationId, type = 'other', name } = req.body;
    if (!userId) { discard(); return res.status(400).json({ error: 'userId is required' }); }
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
    const fileSize = req.file.size;""")
edit(SV, [
("upload: display name cleaned and length-limited", r"        name: name || req.file.originalname,",
 r"        name: String(name || req.file.originalname).replace(/[\r\n\0]/g, ' ').slice(0, 200),"),
("upload: type length-limited", r"""        type,
        name: String(name""", r"""        type: String(type).slice(0, 50),
        name: String(name"""),
("upload: remove the stored file if saving fails",
 r"""    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: String(err) });""",
 r"""    res.json(doc);
  } catch (err) {
    discard();
    res.status(500).json({ error: String(err) });"""),
])
between(SV, "document access: short-lived single-document links instead of the session token in the URL",
 r"""// Authenticated document file access — admin OR the document's owner only.""",
 r"""    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
""",
 r"""// Short-lived, single-document access links. A browser cannot attach an Authorization header to <img>, <iframe>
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
    const docs = await prisma.document.findMany({ where: { id: { in: ids } }, select: { id: true, userId: true } });
    const links: Record<string, string> = {};
    for (const d of docs) {
      if (requester.role === 'admin' || d.userId === requester.id) {
        links[d.id] = jwt.sign({ purpose: 'doc', docId: d.id }, JWT_SECRET, {
          expiresIn: '15m', issuer: JWT_ISSUER, audience: DOC_LINK_AUDIENCE, subject: requester.id, algorithm: 'HS256',
        });
      }
    }
    res.json(links);
  } catch (err) {
    res.status(500).json({ error: String(err) });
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
      const owner = await prisma.document.findUnique({ where: { id: req.params.id }, select: { userId: true } });
      allowed = !!owner && (who.role === 'admin' || owner.userId === who.id);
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
    res.status(500).json({ error: String(err) });
  }
});
""")

# ══ 5. PAYMENTS: callbacks fail closed, constant-time compare, confirmed with the provider ═════════
edit(SV, [
("callback credential check helper (constant-time; refuses everything when the credentials are not configured)",
 r"""// Turn the mobile-money provider's raw failure text into something a member can act on.""",
 r"""// PrimePay callbacks. Before: the credentials were compared with !==, and when the two environment variables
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

// Turn the mobile-money provider's raw failure text into something a member can act on."""),
("both callbacks use the safe check",
 r"""    if (data.username !== PRIMEPAY_CALLBACK_USERNAME || data.password !== PRIMEPAY_CALLBACK_PASSWORD) {""",
 r"""    if (!callbackAuthorised(data)) {""", 2),
("mobile-money callback: a 'completed' claim is confirmed with PrimePay before anything is activated; completed payments cannot be changed by a replay",
 r"""    const internalStatus = mapCollectionStatus(data.final_status);

    const payment = await prisma.payment.findFirst({ where: { transactionId: externalRef } });
    if (payment) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });""",
 r"""    const claimedStatus = mapCollectionStatus(data.final_status);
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
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });"""),
("card callback: same confirmation",
 r"""    const internalStatus = data.final_status === 300 ? 'completed' : 'failed';

    const payment = await prisma.payment.findFirst({ where: { transactionId: externalRef } });
    if (payment) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });""",
 r"""    const claimedStatus = data.final_status === 300 ? 'completed' : 'failed';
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
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });"""),
("raw card numbers: this route is OFF unless ENABLE_CARD_PAYMENTS=true (the app is Mobile Money only; handling card data would put the server in PCI scope)",
 r"""app.post('/api/payments/initiate-card', authenticateToken, paymentLimiter, async (req, res) => {
  try {""",
 r"""app.post('/api/payments/initiate-card', authenticateToken, paymentLimiter, async (req, res) => {
  if (process.env.ENABLE_CARD_PAYMENTS !== 'true') {
    return res.status(410).json({ error: 'Card payments are not enabled. Please pay with mobile money.' });
  }
  try {"""),
])

# ══ 6. BACKUPS and static files ════════════════════════════════════════════════════════════════════
edit(SV, [
("backup folder only readable by the server's user", r"if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });",
 r"if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });"),
("backup files only readable by the server's user", r"const out = fs.createWriteStream(filepath);", r"const out = fs.createWriteStream(filepath, { mode: 0o600 });"),
("restore: it only pretended to work and answered 'success' without restoring anything; now it says so",
 r"""    if (!sourceBackup || sourceBackup.status !== 'completed') {
      return res.status(400).json({ error: 'Source backup is not restorable' });
    }

    res.json({ success: true });""",
 r"""    if (!sourceBackup || sourceBackup.status !== 'completed') {
      return res.status(400).json({ error: 'Source backup is not restorable' });
    }

    // Restoring overwrites the live database, so it is deliberately NOT done from the web app. This route used
    // to answer "success" without restoring anything, which could give a false sense of safety.
    return res.status(501).json({ error: 'Restore is done manually on the server (see deploy/SETUP_VPS.md, "Restore").' });"""),
("certificate static folder: no directory listing, no dotfiles",
 r"""app.use('/uploads/certificates', express.static(path.resolve(__dirname, '../../uploads/certificates')));""",
 r"""app.use('/uploads/certificates', express.static(path.resolve(__dirname, '../../uploads/certificates'), { index: false, dotfiles: 'deny' }));"""),
])

# ══ 7. ERRORS: nothing internal reaches the browser ════════════════════════════════════════════════
rsub(SV, "500 responses no longer echo raw errors (Prisma messages leaked table names and query fragments)",
     r"res\.status\(500\)\.json\(\{ error: String\((\w+)\) \}\)", r"res.status(500).json({ error: publicError(\1) })", 20)
edit(SV, [
("JSON 404 for unknown API routes + last-resort error handler (no stack traces, bad JSON is a clean 400)",
 r"""app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);""",
 r"""app.use('/api', (_req, res) => {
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
  console.log(`Backend server running on port ${PORT}`);"""),
])

# ══ 8. SCHEMA + admin password tool ════════════════════════════════════════════════════════════════
edit('server/prisma/schema.prisma', [
 ("user.tokenValidAfter (sessions issued before a password change stop working)",
  "  lastReminderAt               DateTime?\n", "  lastReminderAt               DateTime?\n  tokenValidAfter              DateTime?\n"),
])
if os.path.exists('server/src/setAdminPassword.ts'):
    edit('server/src/setAdminPassword.ts', [
     ("password rotation also signs that admin out everywhere",
      "    data: { password: hash, resetToken: null, resetTokenExpiry: null },",
      "    data: { password: hash, resetToken: null, resetTokenExpiry: null, tokenValidAfter: new Date() },"),
     ("comment updated",
      "// pending reset links for that account. Sessions already open stay valid for up to 24 hours; to end them\n// immediately as well, change JWT_SECRET in server/.env and restart the server (everyone signs in again).",
      "// pending reset links for that account, and signs that admin out everywhere: their old sessions stop working\n// at once."),
    ])

# the seed script must never contain real passwords (safe no-op when already clean)
seed = load('server/src/seedAdmins.ts')
if "Misa#" in seed:
    seed = re.sub(r"password: '[^']+'", "password: process.env.ADMIN_SEED_PASSWORD || (() => { throw new Error('Set ADMIN_SEED_PASSWORD'); })()", seed)
    save('server/src/seedAdmins.ts', seed); print("[OK]   server/src/seedAdmins.ts: hard-coded admin passwords removed (they are burned: rotate them)")
else:
    print("[OK]   server/src/seedAdmins.ts: already free of hard-coded passwords")

# ══ 9. EMAIL TEMPLATES: user-supplied text is escaped ══════════════════════════════════════════════
ET = 'server/src/emailTemplates.ts'
s = load(ET)
if 'const esc = ' not in s:
    s = s.replace("export const welcomeEmail", "// Everything a person typed (names, reasons, messages) is escaped before it goes into email HTML.\nconst esc = (v: unknown): string =>\n  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\"/g, '&quot;').replace(/'/g, '&#39;');\n\nexport const welcomeEmail", 1)
    save(ET, s)
edit(ET, [
 ("headings escaped", r"""font-size:18px;color:#111827;">${heading}</h2>""", r"""font-size:18px;color:#111827;">${esc(heading)}</h2>"""),
 ("button link escaped", r"""<a href="${cta.url}" """, r"""<a href="${esc(cta.url)}" """),
 ("reason escaped", r"""color:#991b1b;">${reason}</p>""", r"""color:#991b1b;">${esc(reason)}</p>"""),
 ("message escaped", r"""color:#92400e;">${message}</p>""", r"""color:#92400e;">${esc(message)}</p>"""),
 ("announcement text escaped", r"""${content.replace(/\n/g, '<br>')}""", r"""${esc(content).replace(/\n/g, '<br>')}"""),
])
rsub(ET, "names escaped in message bodies", r"Dear \$\{name\}", "Dear ${esc(name)}", 4)

# ══ 10. FRONTEND ═══════════════════════════════════════════════════════════════════════════════════
edit('src/components/MemberManagement.tsx', [
 ("CSV export: cells starting with = + - @ are neutralised (member names come from sign-up forms; Excel runs them as formulas)",
  r"""    const esc = (v: unknown) => {
      const str = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    };""",
  r"""    // A cell starting with = + - @ (or a tab / carriage return) is run as a formula by Excel and Sheets.
    // Names come from public sign-up forms, so such cells are prefixed with an apostrophe to stay plain text.
    const esc = (v: unknown) => {
      let str = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
      return /[",\n\r]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    };"""),
])
edit('src/services/auditService.ts', [
 ("audit CSV: properly quoted (commas in descriptions broke columns) and formula-safe",
  r"""      return [headers, ...rows].map(row => row.join(',')).join('\n');""",
  r"""      const cell = (v: unknown) => {
        let str = v === null || v === undefined ? '' : String(v);
        if (/^[=+\-@\t\r]/.test(str)) str = "'" + str;
        return /[",\n\r]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
      };
      return [headers, ...rows].map(row => row.map(cell).join(',')).join('\n');"""),
])
edit('src/services/memberService.ts', [
 ("service: short-lived document links",
  "  async getDraftReminderStatus(): Promise<",
  "  async getDocumentLinks(ids: string[]): Promise<Record<string, string>> {\n    return fetchJson(`${API_BASE}/documents/links`, { method: 'POST', body: JSON.stringify({ ids }) });\n  }\n\n  async getDraftReminderStatus(): Promise<"),
])
ra = 'src/components/RegistrationApproval.tsx'
edit(ra, [
 ("admin document viewer: per-document 15-minute links instead of the session token in the URL",
  "  const docAuthToken = typeof window !== 'undefined' ? (localStorage.getItem('authToken') || '') : '';\n",
  r"""  // Per-document links that expire in 15 minutes. The session token must never travel in a URL.
  const [docLinks, setDocLinks] = useState<Record<string, string>>({});
  useEffect(() => {
    const ids = (selectedApplication?.documents || []).map((d) => d.id);
    if (ids.length === 0) { setDocLinks({}); return; }
    let cancelled = false;
    const load = () => memberService.getDocumentLinks(ids)
      .then((links) => { if (!cancelled) setDocLinks(links); })
      .catch(() => { if (!cancelled) setDocLinks({}); });
    load();
    const timer = setInterval(load, 10 * 60 * 1000); // refreshed before the 15 minutes run out
    return () => { cancelled = true; clearInterval(timer); };
  }, [selectedApplication]);
"""),
])
rsub(ra, "document links use ?ft= (single-document token)", r"/api/documents/file/\$\{(doc|previewDoc)\.id\}\?token=\$\{docAuthToken\}", r"/api/documents/file/${\1.id}?ft=${docLinks[\1.id] || ''}", 5)

# ══ 11. TESTS, CONFIG EXAMPLES, DOCS ═══════════════════════════════════════════════════════════════
here = os.path.dirname(os.path.abspath(__file__))
for src, dst in (('security.test.mjs', 'server/tests/security.test.mjs'),
                 ('nginx.misamembership.online.conf', 'deploy/nginx.misamembership.online.conf'),
                 ('SECURITY.md', 'docs/SECURITY.md')):
    for cand in (os.path.join(here, src), src):
        if os.path.exists(cand):
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            save(dst, load(cand)); print(f"[OK]   {dst} installed"); break
    else:
        print(f"[WARN] {src} not found next to this script; copy it to {dst} yourself.")

pj = 'server/package.json'
d = json.loads(load(pj))
d.setdefault('scripts', {})['test:security'] = 'node --test tests/'
save(pj, json.dumps(d, indent=2) + '\n'); print(f"[OK]   {pj}: npm run test:security added")

ex = 'server/.env.example'
s = load(ex)
if 'CORS_ORIGINS' not in s:
    s = s.rstrip('\n') + """

# --- Security (production) ---
NODE_ENV=production
# Sites allowed to call the API from a browser (comma separated). Defaults to APP_BASE_URL.
CORS_ORIGINS=
# Optional: only these IPs may sign in as admin or use admin routes (comma separated). Empty = no restriction.
ADMIN_ALLOWED_IPS=
# Raw card numbers are never handled by this server unless this is "true". Leave it empty (Mobile Money only).
ENABLE_CARD_PAYMENTS=
"""
    save(ex, s); print(f"[OK]   {ex}: security settings documented")

print("\nStep-13 applied. Now run:  cd server && npx prisma db push && npx tsc --noEmit && cd .. && npx tsc --noEmit -p tsconfig.app.json")
