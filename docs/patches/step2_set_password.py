#!/usr/bin/env python3
"""Step 2: set-password / invite flow. Run from the project root AFTER step 1.
Each patch asserts its anchor matches exactly once; on any mismatch nothing is written."""
import sys

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

SERVER = 'server/src/server.ts'

patch(SERVER, [

("import memberInviteEmail",
"announcementEmail, applicationUnderReviewEmail } from './emailTemplates';",
"announcementEmail, applicationUnderReviewEmail, memberInviteEmail } from './emailTemplates';"),

("helpers: cooldown + invite sender",
"""// Authentication routes
// Forgot password""",
"""// ─── Set-password / invite helpers ───────────────────────────────────────────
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
  await prisma.user.update({ where: { id: user.id }, data: { resetToken: token, resetTokenExpiry: expiry } });
  const e = memberInviteEmail(`${user.firstName} ${user.lastName}`, `${APP_BASE_URL}/reset-password?token=${token}`);
  sendEmail(user.email, e.subject, e.html).catch(() => {});
};

// Authentication routes
// Forgot password"""),

("forgot-password: cooldown",
"""    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour""",
"""    if (user && !authEmailCoolingDown(user.id)) {
      const token = crypto.randomBytes(32).toString('hex');
      const expiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour"""),

("reset/set-password: shared handler, clearer old-link message, both routes",
"""app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body as { token?: string; password?: string };
    if (!token || !password) return res.status(400).json({ error: 'Token and new password are required' });
    if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const user = await prisma.user.findFirst({
      where: { resetToken: String(token), resetTokenExpiry: { gt: new Date() } },
    });
    if (!user) return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });
    const hashed = await bcrypt.hash(String(password), 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed, resetToken: null, resetTokenExpiry: null },
    });
    res.json({ success: true, message: 'Your password has been reset. You can now log in.' });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
""",
"""// Used for both "forgot password" links and first-time "set your password" invites.
// Only the NEWEST link works (one token per user), so an older email gets a clear message.
const setOrResetPassword = async (req: express.Request, res: express.Response) => {
  try {
    const { token, password } = req.body as { token?: string; password?: string };
    if (!token || !password) return res.status(400).json({ error: 'Token and new password are required' });
    if (String(password).length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const user = await prisma.user.findFirst({ where: { resetToken: String(token) } });
    if (!user) {
      return res.status(400).json({
        error: 'This link is no longer valid. If you received more than one email from us, use the link in the most recent one, or request a new link from the login page.',
      });
    }
    if (!user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
      return res.status(400).json({ error: 'This link has expired. Please request a new one from the login page ("Forgot password?").' });
    }
    const hashed = await bcrypt.hash(String(password), 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashed, resetToken: null, resetTokenExpiry: null },
    });
    res.json({ success: true, message: 'Your password has been set. You can now log in.' });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
};
app.post('/api/auth/reset-password', setOrResetPassword);
app.post('/api/auth/set-password', setOrResetPassword);
"""),

("login: PASSWORD_NOT_SET branch",
"""    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
""",
"""    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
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
"""),

("Add Member: send invite, never return password hash",
"""    res.json(newMember);
  } catch (err) {
    console.error('POST /api/members failed. Body was:'""",
"""    // Admin-added members have no password: email them a link (24h) to set one.
    let inviteSent = false;
    if (!newMember.password) {
      try { await sendSetPasswordInvite(newMember); inviteSent = true; }
      catch (e) { console.error('Invite email failed for new member:', e); }
    }
    res.json({ ...publicUser(newMember), inviteSent });
  } catch (err) {
    console.error('POST /api/members failed. Body was:'"""),
])

patch('src/components/AddMemberDialog.tsx', [
("toast mentions the invite email",
"""        description: `${newMember.firstName} ${newMember.lastName} has been added successfully`,""",
"""        description: `${newMember.firstName} ${newMember.lastName} has been added. ` +
          ((newMember as { inviteSent?: boolean }).inviteSent
            ? 'An email was sent so they can set their password.'
            : 'No invite email went out, so ask them to use "Forgot password" on the login page.'),"""),
])
print("\nStep-2 patches applied.")
