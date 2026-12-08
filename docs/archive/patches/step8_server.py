#!/usr/bin/env python3
"""Step 8 (server): backend support for the registration wizard + closes several privilege holes.
Run from the project root. Every anchor must match exactly once; on any mismatch nothing is written to that file.
AFTER running: cd server && npx prisma db push   (adds the new expectedGraduation column)"""
import sys

def load(p): return open(p, encoding='utf-8').read()

def patch(path, pairs):
    s = load(path)
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

SERVER = 'server/src/server.ts'
patch(SERVER, [

# 1 ── registration: nobody can choose their own role or tier ───────────────────────────────
("register: role/tier/category decided by the server, password length enforced",
"""    const {
      email,
      password,
      firstName,
      lastName,
      role = 'member',
      membershipTier = null,
      membershipCategory = 'individual'
    } = req.body;

    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ error: 'Email, password, firstName, and lastName are required' });
    }
""",
"""    const { email: rawEmail, password, firstName, lastName } = req.body;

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
"""),

("register: no welcome email at sign-up (it is sent when the application is submitted)",
"""    // Welcome email (non-blocking; skipped gracefully if SMTP not configured)
    { const w = welcomeEmail(user.firstName); sendEmail(user.email, w.subject, w.html).catch(() => {}); }
""",
"""    // (The welcome email is sent when the application is submitted, not at sign-up.)
"""),

("register: rate limiter",
"app.post('/api/auth/register', async (req, res) => {",
"""// Public endpoint: limit sign-ups per IP so it cannot be used to flood the database or send mail.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  message: { error: 'Too many sign-up attempts from this connection. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

app.post('/api/auth/register', registerLimiter, async (req, res) => {"""),

# 2 ── applications: create or update-on-resubmit, no client-set review fields ───────────────
("applications: server controls userId/status; resubmission updates the same record; welcome email once",
"""    // Create application
    const newApp = await prisma.registrationapplication.create({
      data: {
        id: uuidv4(),
        ...req.body
      }
    });
""",
"""    // The client may not set review/approval fields, and may not apply on someone else's behalf.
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

    // When MISA asked for more information, the member's corrected submission UPDATES that same
    // application (instead of piling up a duplicate that admins would have to reconcile).
    const awaitingInfo = await prisma.registrationapplication.findFirst({
      where: { userId: applicantId, status: 'requires_info' },
      orderBy: { submittedAt: 'desc' },
    });
    const priorApplications = await prisma.registrationapplication.count({ where: { userId: applicantId } });

    const newApp = awaitingInfo
      ? await prisma.registrationapplication.update({
          where: { id: awaitingInfo.id },
          data: { ...appBody, status: 'submitted', submittedAt: new Date() },
        })
      : await prisma.registrationapplication.create({
          data: { id: uuidv4(), ...appBody },
        });

    // Welcome email on the first submission only (non-blocking; skipped if SMTP is not configured).
    if (!awaitingInfo && priorApplications === 0) {
      try {
        const who = await prisma.user.findUnique({ where: { id: applicantId }, select: { firstName: true, email: true } });
        if (who) { const w = welcomeEmail(who.firstName); sendEmail(who.email, w.subject, w.html).catch(() => {}); }
      } catch { /* never block a submission on email */ }
    }
"""),

# 3 ── "my application": return the whole record so the wizard can prefill it ────────────────
("applications/mine: return the member's full application",
"      orderBy: { submittedAt: 'desc' },\n      select: { id: true, status: true, notes: true, rejectionReason: true, submittedAt: true },\n    });",
"      orderBy: { submittedAt: 'desc' },\n    });"),

# 4 ── generic application PUT is admin-only (no caller in the app uses it as a member) ──────
("PUT /applications/:id: admin only",
"app.put('/api/applications/:id', authenticateToken, async (req, res) => {",
"// Admin only: before, any logged-in member could rewrite any application, including its status.\napp.put('/api/applications/:id', requireAdmin, async (req, res) => {"),

# 5 ── documents: members only see / add to their own ────────────────────────────────────────
("GET /documents: members see only their own",
"""    const { userId } = req.query;
    const where = userId ? { userId: String(userId) } : {};
    const docs = await prisma.document.findMany({ where, orderBy: { uploadedAt: 'desc' } });""",
"""    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const { userId } = req.query;
    // Members only ever see their own documents (this used to return EVERY member's documents
    // to any logged-in user when no userId was given).
    const scopedUserId = requester?.role === 'admin' ? (userId ? String(userId) : null) : String(requester?.id);
    const where = scopedUserId ? { userId: scopedUserId } : {};
    const docs = await prisma.document.findMany({ where, orderBy: { uploadedAt: 'desc' } });"""),

("POST /documents/upload: only to your own account / application",
"""    const { userId, applicationId, type = 'other', name } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });""",
"""    const { userId, applicationId, type = 'other', name } = req.body;
    if (!userId) return res.status(400).json({ error: 'userId is required' });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const uploader = (req as any).user;
    if (uploader?.role !== 'admin') {
      if (String(userId) !== String(uploader?.id)) {
        return res.status(403).json({ error: 'You can only upload documents to your own account' });
      }
      if (applicationId) {
        const own = await prisma.registrationapplication.findFirst({ where: { id: String(applicationId), userId: String(uploader?.id) }, select: { id: true } });
        if (!own) return res.status(403).json({ error: 'That application does not belong to you' });
      }
    }"""),

# 6 ── students may only pay the student tier ────────────────────────────────────────────────
("payments: category 'student' can only subscribe to the student tier",
"""  if (user.membershipCategory === 'institutional' && tier !== 'institutional') {
    return {
      allowed: false,
      status: 400,
      error: 'Institutional members can only subscribe to institutional tier'
    } satisfies TierAllowedResult;
  }
""",
"""  if (user.membershipCategory === 'institutional' && tier !== 'institutional') {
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
"""),
])

# 7 ── schema: expected graduation date (students) on the application ───────────────────────
SCHEMA = 'server/prisma/schema.prisma'
s = load(SCHEMA)
if 'expectedGraduation' in s:
    print(f"[SKIP] {SCHEMA}: expectedGraduation already present")
else:
    a = s.find('model registrationapplication {')
    if a == -1:
        print("[FAIL] schema: registrationapplication model not found"); sys.exit(1)
    b = s.find('\n}\n', a)
    block = s[a:b]
    marker = '  dutyStation                  String?\n'
    if block.count(marker) != 1:
        print("[FAIL] schema: dutyStation line not found exactly once in registrationapplication"); sys.exit(1)
    block = block.replace(marker, marker + '  expectedGraduation           DateTime?\n')
    s = s[:a] + block + s[b:]
    open(SCHEMA, 'w', encoding='utf-8').write(s)
    print(f"[OK]   {SCHEMA}: registrationapplication.expectedGraduation added")

print("\nStep-8 server patches applied. Now run:  cd server && npx prisma db push && npx tsc --noEmit")
