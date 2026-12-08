#!/usr/bin/env python3
"""Step 11 (server): payment hardening + clear failure reasons, renewal reminder emails.
Run from the project root. AFTER running: cd server && npx prisma db push && npx tsc --noEmit
Also copies setAdminPassword.ts into server/src if it sits next to this script."""
import sys, os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))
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

("payment failure explainer (turns the provider's message into plain words)",
"app.post('/api/payments/mobile-money/initiate', authenticateToken, paymentLimiter, async (req, res) => {",
"""// Turn the mobile-money provider's raw failure text into something a member can act on.
const describePaymentFailure = (raw?: string): string => {
  const m = String(raw || '').toLowerCase();
  if (/insufficient|not enough|low balance|balance/.test(m)) return 'Insufficient funds in your mobile money wallet. Top up and try again.';
  if (/pin|incorrect|invalid.*(code|credential)|wrong/.test(m)) return 'The payment was not approved: the PIN was incorrect or not entered. Please try again.';
  if (/cancel|declin|reject|denied|refus/.test(m)) return 'The payment was cancelled or declined on your phone. You can try again whenever you are ready.';
  if (/time.?out|expired|no response|not respond/.test(m)) return 'The payment prompt timed out before it was approved. Please try again and approve it promptly.';
  if (/limit|exceed/.test(m)) return 'The payment was blocked by a transaction limit on your mobile money account.';
  return raw && raw.trim() ? `The payment was not completed: ${raw.trim()}` : 'The payment was not completed. Please try again.';
};

app.post('/api/payments/mobile-money/initiate', authenticateToken, paymentLimiter, async (req, res) => {"""),

("initiate: only for yourself, and validate the phone number",
"""    if (!userId || !amount || !accountNumber || !tier) {
      return res.status(400).json({ error: 'userId, amount, accountNumber, and tier are required' });
    }

    assertPrimePayConfigured();""",
"""    if (!userId || !amount || !accountNumber || !tier) {
      return res.status(400).json({ error: 'userId, amount, accountNumber, and tier are required' });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const payer = (req as any).user;
    if (payer?.role !== 'admin' && String(userId) !== String(payer?.id)) {
      return res.status(403).json({ error: 'You can only pay for your own membership' });
    }
    const normalisedNumber = String(accountNumber).replace(/\\D/g, '').replace(/^0/, '260');
    if (!/^260\\d{9}$/.test(normalisedNumber)) {
      return res.status(400).json({ error: 'Please enter a valid Zambian mobile money number, for example 0977 123 456.' });
    }

    assertPrimePayConfigured();"""),

("status: only your own payment",
"    const payment = await prisma.payment.findFirst({ where: { transactionId: String(referenceId) } });\n",
"""    const payment = await prisma.payment.findFirst({ where: { transactionId: String(referenceId) } });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const asker = (req as any).user;
    if (payment && asker?.role !== 'admin' && payment.userId !== asker?.id) {
      return res.status(403).json({ error: 'That payment does not belong to you' });
    }
"""),

("status: include a plain-words failure reason",
"""    res.json({
      referenceId,
      status: internalStatus,
      provider: primePayStatus,
    });
  } catch (err) {
    console.error('Mobile money status error:', err);""",
"""    res.json({
      referenceId,
      status: internalStatus,
      message: internalStatus === 'failed' ? describePaymentFailure(primePayStatus.response_message) : undefined,
      provider: primePayStatus,
    });
  } catch (err) {
    console.error('Mobile money status error:', err);"""),

("activate-from-payment: only for yourself",
"      return res.status(400).json({ error: 'userId, tier, billingPeriod and referenceId are required' });\n    }\n",
"""      return res.status(400).json({ error: 'userId, tier, billingPeriod and referenceId are required' });
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const activator = (req as any).user;
    if (activator?.role !== 'admin' && String(userId) !== String(activator?.id)) {
      return res.status(403).json({ error: 'You can only activate your own membership' });
    }
"""),

("activate-from-payment: trust what was actually paid for, not what the browser says",
"""    if (payment.status !== 'completed') {
      return res.status(400).json({ error: 'Payment is not completed yet' });
    }
""",
"""    if (payment.status !== 'completed') {
      return res.status(400).json({ error: 'Payment is not completed yet' });
    }
    // The tier and period come from the stored payment record, so paying for a cheaper plan and
    // then asking for a dearer one cannot work.
    const paidTier = payment.tier || String(tier);
    const paidPeriod = payment.billingPeriod || String(billingPeriod);
"""),

("activate-from-payment: use the paid tier/period",
"""      subscription = await activateSubscription(
        String(userId),
        String(tier),
        String(billingPeriod),
        payment.id
      );""",
"""      subscription = await activateSubscription(
        String(userId),
        paidTier,
        paidPeriod,
        payment.id
      );"""),

("import renewal email template",
"memberInviteEmail, draftReminderEmail } from './emailTemplates';",
"memberInviteEmail, draftReminderEmail, renewalReminderEmail } from './emailTemplates';"),

("renewal reminder emails: daily job",
"""app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});""",
"""// ─── Renewal reminder emails ─────────────────────────────────────────────────────────────────
// Once a day: a member gets ONE email when their membership has 30 days or less left, and one more at
// 7 days or less. `renewalReminderStage` on the subscription remembers what was sent, so restarting the
// server never repeats an email. Skipped when email is not configured, and for members who already renewed.
const RENEWAL_STAGES = [{ stage: 2, days: 7 }, { stage: 1, days: 30 }]; // 7-day pass first
const runRenewalReminders = async () => {
  if (!isEmailConfigured()) return;
  try {
    let sent = 0;
    for (const { stage, days } of RENEWAL_STAGES) {
      const now = new Date();
      const due = await prisma.subscription.findMany({
        where: {
          status: 'active',
          endDate: { gt: now, lte: new Date(now.getTime() + days * 24 * 60 * 60 * 1000) },
          renewalReminderStage: { lt: stage },
        },
        include: { user: { select: { firstName: true, lastName: true, email: true, membershipStatus: true } } },
        take: 100,
      });
      for (const sub of due) {
        if (sub.user.membershipStatus === 'suspended') continue;
        // Already renewed? A later active subscription means there is nothing to remind about.
        const renewed = await prisma.subscription.findFirst({
          where: { userId: sub.userId, status: 'active', endDate: { gt: sub.endDate } },
          select: { id: true },
        });
        if (renewed) {
          await prisma.subscription.update({ where: { id: sub.id }, data: { renewalReminderStage: stage } });
          continue;
        }
        const daysLeft = Math.max(1, Math.ceil((sub.endDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));
        const e = renewalReminderEmail(`${sub.user.firstName} ${sub.user.lastName}`, daysLeft, sub.endDate, `${APP_BASE_URL}/dashboard`);
        const r = await sendEmail(sub.user.email, e.subject, e.html);
        if (r.sent) {
          await prisma.subscription.update({ where: { id: sub.id }, data: { renewalReminderStage: stage } });
          sent++;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    if (sent) console.log(`[renewal-reminders] sent ${sent} email(s)`);
  } catch (err) {
    console.error('[renewal-reminders] failed:', err);
  }
};

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
  setTimeout(runRenewalReminders, 60 * 1000);                 // shortly after start-up
  setInterval(runRenewalReminders, 24 * 60 * 60 * 1000);      // then daily
});"""),
])

# schema: remember which reminder each subscription has had
SCHEMA = 'server/prisma/schema.prisma'
s = load(SCHEMA)
if 'renewalReminderStage' in s:
    print(f"[SKIP] {SCHEMA}: renewalReminderStage already present")
else:
    a = s.find('model subscription {')
    b = s.find('\n}\n', a)
    block = s[a:b]
    marker = '  autoRenew Boolean  @default(true)\n'
    if a == -1 or block.count(marker) != 1:
        print("[FAIL] schema: autoRenew line not found exactly once in the subscription model"); sys.exit(1)
    block = block.replace(marker, marker + '  renewalReminderStage Int @default(0)\n')
    open(SCHEMA, 'w', encoding='utf-8').write(s[:a] + block + s[b:])
    print(f"[OK]   {SCHEMA}: subscription.renewalReminderStage added")

# email template
with open('server/src/emailTemplates.ts', 'a', encoding='utf-8') as f:
    f.write("""
export const renewalReminderEmail = (name: string, daysLeft: number, endDate: Date, renewUrl: string) => ({
  subject: daysLeft <= 7
    ? `Your MISA Zambia membership expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`
    : 'Your MISA Zambia membership is due for renewal soon',
  html: shell(
    `Hello ${name}, time to renew`,
    `<p>Your MISA Zambia membership expires on <strong>${endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong> (${daysLeft} day${daysLeft === 1 ? '' : 's'} from now).</p>
     <p>Renew from your dashboard with mobile money to stay a member without a break. Your certificate and member number stay the same.</p>`,
    { label: 'Renew my membership', url: renewUrl }
  ),
});
""")
print("[OK]   server/src/emailTemplates.ts: renewalReminderEmail added")

for cand in (os.path.join(HERE, 'setAdminPassword.ts'), 'setAdminPassword.ts'):
    if os.path.exists(cand):
        shutil.copy(cand, 'server/src/setAdminPassword.ts'); print("[OK]   server/src/setAdminPassword.ts installed"); break
else:
    print("[WARN] setAdminPassword.ts not found next to this script; copy it into server/src yourself.")

print("\nStep-11 server patches applied. Now run:  cd server && npx prisma db push && npx tsc --noEmit")
