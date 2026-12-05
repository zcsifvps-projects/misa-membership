#!/usr/bin/env python3
"""Step 10 (server): draft-member reminder emails + corrected welcome email text.
Run from the project root. AFTER running: cd server && npx prisma db push && npx tsc --noEmit"""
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

patch('server/prisma/schema.prisma', [
 ("user.lastReminderAt (so nobody is reminded twice in a week)",
  "  lastLogin                    DateTime?\n",
  "  lastLogin                    DateTime?\n  lastReminderAt               DateTime?\n"),
])

patch('server/src/emailTemplates.ts', [
 ("welcome email now says the application was received (it is sent at submission)",
"""    `<p>Thank you for registering with the MISA Zambia Membership Platform. Your account has been created.</p>
     <p>The next step is to complete your membership application (KYC). Once submitted, our team will review it and let you know the outcome.</p>`,""",
"""    `<p>Thank you for applying to join MISA Zambia. We have received your membership application.</p>
     <p>Our team will review it and you will see the outcome on your dashboard. If we need anything more from you, we will ask there.</p>`,"""),
])
with open('server/src/emailTemplates.ts', 'a', encoding='utf-8') as f:
    f.write("""
export const draftReminderEmail = (name: string, continueUrl: string) => ({
  subject: 'Finish your MISA Zambia membership application',
  html: shell(
    `Hello ${name}, your application is waiting`,
    `<p>You created an account on the MISA Zambia Membership Platform but have not yet submitted your membership application.</p>
     <p>Sign in to pick up where you left off. It only takes a few minutes, and anything you already entered is saved.</p>`,
    { label: 'Continue my application', url: continueUrl }
  ),
});
""")
print("[OK]   server/src/emailTemplates.ts: draftReminderEmail added")

patch('server/src/server.ts', [
 ("import isEmailConfigured",
  "import { sendEmail } from './mailer';",
  "import { sendEmail, isEmailConfigured } from './mailer';"),
 ("import draftReminderEmail",
  "applicationUnderReviewEmail, memberInviteEmail } from './emailTemplates';",
  "applicationUnderReviewEmail, memberInviteEmail, draftReminderEmail } from './emailTemplates';"),
 ("routes: GET/POST /api/admin/draft-reminders",
  "app.post('/api/applications/:id/request-info', requireAdmin, async (req, res) => {",
"""// ─── Admin: remind members who signed up but never submitted their application ──────────────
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
    res.status(500).json({ error: String(err) });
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
    res.status(500).json({ error: String(err) });
  }
});

app.post('/api/applications/:id/request-info', requireAdmin, async (req, res) => {"""),
])
print("\nStep-10 server patches applied. Now run:  cd server && npx prisma db push && npx tsc --noEmit")
