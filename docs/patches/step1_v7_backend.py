#!/usr/bin/env python3
"""Step 1: v7 backend fixes + small frontend support. Run from the project root (~/misa-platform).
Every patch asserts its anchor matches exactly once, so it either applies cleanly or changes nothing."""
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

("assertTierAllowedForUser: actingAsAdmin param",
"""const assertTierAllowedForUser = async (userId: string, tier: string): Promise<TierAllowedResult> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, membershipCategory: true, registrationStatus: true }
  });

  if (!user) {
    return { allowed: false, status: 404, error: 'User not found' } satisfies TierAllowedResult;
  }
""",
"""const assertTierAllowedForUser = async (userId: string, tier: string, actingAsAdmin = false): Promise<TierAllowedResult> => {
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
"""),

("POST /api/subscriptions: admin-only + override flow",
"""app.post('/api/subscriptions', authenticateToken, async (req, res) => {
  try {
    const { userId, tier, amount, billingPeriod } = req.body;

    const allowed = await assertTierAllowedForUser(String(userId), String(tier));
    if (!allowed.allowed) {
      return res.status(allowed.status).json({ error: allowed.error });
    }

    const activeSubscription = await getActiveSubscriptionConflict(String(userId), String(tier));
    if (activeSubscription) {
      return res.status(409).json({
        error: 'Subscription already active',
        activeUntil: activeSubscription.endDate
      });
    }
""",
"""// Admin-only: members activate through the payment flow (/subscriptions/activate-from-payment),
// never by calling this route. Previously any logged-in member could create their own
// active subscription here without paying.
app.post('/api/subscriptions', requireAdmin, async (req, res) => {
  try {
    const { userId, tier, amount, billingPeriod, category } = req.body;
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
"""),

("POST /api/subscriptions: no fake completed payment",
"""    // Create payment record
    await prisma.payment.create({
      data: {
        id: uuidv4(),
        userId,
        subscriptionId: subscription.id,
        amount: parseFloat(amount),
        paymentMethod: req.body.paymentMethod || 'Manual',
        description: `${tier.toUpperCase()} Membership - ${billingPeriod}`,
        status: 'completed'
      }
    });

    // Update user tier
    await prisma.user.update({
      where: { id: userId },
      data: {
        membershipTier: tier,
        membershipStatus: 'active'
      }
    });
""",
"""    // An admin tier change is NOT a payment. Only record one when the admin explicitly says
    // money was received (recordPayment: true), otherwise revenue figures get inflated.
    if (req.body.recordPayment === true) {
      await prisma.payment.create({
        data: {
          id: uuidv4(),
          userId,
          subscriptionId: subscription.id,
          amount: parseFloat(amount),
          paymentMethod: req.body.paymentMethod || 'Manual',
          description: `${tier.toUpperCase()} Membership - ${billingPeriod}`,
          status: 'completed'
        }
      });
    }

    // Update user tier (and category, when the admin supplied a valid one)
    await prisma.user.update({
      where: { id: userId },
      data: {
        membershipTier: tier,
        membershipStatus: 'active',
        ...(newCategory ? { membershipCategory: newCategory } : {})
      }
    });
"""),

("GET /api/members: hide secrets + currentValidUntil",
"""app.get('/api/members', requireAdmin, async (req, res) => {
  try {
    const members = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(members);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
""",
"""// Never send password hashes or reset tokens to the browser, even to admins.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const publicUser = (u: any) => {
  if (!u) return u;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password, resetToken, resetTokenExpiry, ...safe } = u;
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

app.get('/api/members', requireAdmin, async (req, res) => {
  try {
    const members = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' }
    });
    res.json(await withValidity(members));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
"""),

("GET /api/members/:id: owner/admin only + validity",
"""app.get('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    const member = await prisma.user.findUnique({ where: { id: req.params.id } });
    if (!member) return res.status(404).json({ error: 'User not found' });
    res.json(member);
""",
"""app.get('/api/members/:id', authenticateToken, async (req, res) => {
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
"""),

("GET /api/payments: members may read their own",
"""app.get('/api/payments', requireAdmin, async (req, res) => {
  try {
    const { userId, status } = req.query;
    const filter: Prisma.paymentWhereInput = {};
    if (userId) filter.userId = String(userId);
""",
"""app.get('/api/payments', authenticateToken, async (req, res) => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const { userId, status } = req.query;
    const isAdminReq = requester?.role === 'admin';
    // Members may only fetch their own payment history.
    if (!isAdminReq && String(userId || '') !== String(requester?.id)) {
      return res.status(403).json({ error: 'You can only view your own payments' });
    }
    const filter: Prisma.paymentWhereInput = {};
    if (userId) filter.userId = String(userId);
"""),

("DELETE /api/members/:id: explain RESTRICT failures",
"""app.delete('/api/members/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });""",
"""app.delete('/api/members/:id', requireAdmin, async (req, res) => {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    // P2003 = foreign key constraint: members with payment/subscription history are
    // protected on purpose (RESTRICT). Tell the admin what to do instead of a raw error.
    if (err && typeof err === 'object' && (err as { code?: string }).code === 'P2003') {
      return res.status(409).json({ error: 'This member has payment or subscription history and cannot be deleted. Use Suspend instead.' });
    }
    res.status(500).json({ error: String(err) });"""),
])

patch('src/services/memberService.ts', [
("createSubscription: throw instead of swallowing, accept category / recordPayment",
"""    billingPeriod: 'monthly' | 'yearly';
    paymentMethod?: string;
  }): Promise<Subscription | null> {
    try {
      return await fetchJson(`${API_BASE}/subscriptions`, {
        method: 'POST',
        body: JSON.stringify(subscriptionData),
      });
    } catch {
      return null;
    }
  }
""",
"""    billingPeriod: 'monthly' | 'yearly';
    paymentMethod?: string;
    category?: string;
    recordPayment?: boolean;
  }): Promise<Subscription> {
    // Errors propagate so callers can show the real failure (no more false "success" toasts).
    return await fetchJson(`${API_BASE}/subscriptions`, {
      method: 'POST',
      body: JSON.stringify(subscriptionData),
    });
  }
"""),
])

patch('src/types/index.ts', [
("User.currentValidUntil",
"""export interface User {
  id: string;
  email: string;
""",
"""export interface User {
  id: string;
  currentValidUntil?: string | null;
  email: string;
"""),
])
print("\nAll step-1 patches applied.")
