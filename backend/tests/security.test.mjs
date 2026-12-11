// Security regression tests.   Run:  npm run test:security  (from the project root)
//
// Part 1 reads the source code and needs nothing running: it fails if someone later adds an unprotected
// route, re-opens CORS, leaks raw errors, puts the session token back in a URL, and so on.
// Part 2 talks to a RUNNING server (default http://localhost:3002, override with SECURITY_TEST_BASE_URL).
// It is skipped automatically when no server answers. It creates one throwaway member account per run, so
// it only runs against localhost unless you also set ALLOW_TEST_WRITES=1. Never point it at the live site.
import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SOURCE = fs.readFileSync(path.join(here, '../src/server.ts'), 'utf8');

// ── Part 1: static checks ─────────────────────────────────────────────────────────────────────────
const ROUTE_RE = /^app\.(get|post|put|patch|delete)\(\s*(\[[^\]]+\]|'[^']+')\s*,\s*(.*)$/gm;
const routes = [...SOURCE.matchAll(ROUTE_RE)].map((m) => ({
  method: m[1].toUpperCase(),
  path: m[2].replace(/[\[\]']/g, '').split(',')[0].trim(),
  admin: /requireAdmin/.test(m[3]),
  user: /authenticateToken|requireFinance|requireStaff/.test(m[3]),
  finance: /requireFinance/.test(m[3]),
  staff: /requireStaff/.test(m[3]),
}));

// Routes that are allowed to be reachable without a login token. Adding to this list is a security decision.
const PUBLIC = new Set([
  'POST /api/auth/register', 'POST /api/auth/login', 'POST /api/auth/forgot-password',
  'POST /api/auth/reset-password', 'POST /api/auth/set-password',
  'GET /api/membership-config', 'GET /api/config/certificate', 'GET /api/health',
  'GET /api/documents/file/:id',                 // does its own check (document link token or session)
  'POST /api/payments/mobile-money/callback',    // PrimePay server-to-server, credentials + provider confirmation
  'POST /api/payments/card/callback',
  'GET /api/payments/card/return',
  'GET /api/payments/accounts/:id/logo',         // payment-method logos for <img>; only enabled methods, image bytes only
]);

test('route inventory was found', () => assert.ok(routes.length > 60, `only found ${routes.length} routes`));

test('every route requires a login unless it is on the explicit public list', () => {
  const open = routes.filter((r) => !r.admin && !r.user && !PUBLIC.has(`${r.method} ${r.path}`));
  assert.deepEqual(open.map((r) => `${r.method} ${r.path}`), [], 'unprotected routes: protect them or add them to PUBLIC deliberately');
});

test('the public list contains no stale entries', () => {
  const have = new Set(routes.map((r) => `${r.method} ${r.path}`));
  assert.deepEqual([...PUBLIC].filter((p) => !have.has(p)), []);
});

// ── Payments: finance role, payment mode ──────────────────────────────────────────────────────────
const fnBody = (name) => SOURCE.match(new RegExp(`const ${name} = [\\s\\S]*?\\n\\};`))?.[0] ?? '';

test('finance middleware: requireFinance lets ONLY finance in (admins are refused: segregation of duties)', () => {
  const body = fnBody('requireFinance');
  assert.match(body, /role !== 'finance'/);
  assert.ok(!/'admin'/.test(body), 'requireFinance must not accept admin');
});

test('staff middleware accepts exactly admin and finance, and admin keeps the network allow-list', () => {
  const body = fnBody('requireStaff');
  assert.match(body, /role !== 'admin' && role !== 'finance'/);
  assert.match(body, /adminNetworkAllowed/);
});

test('requireAdmin stays admin-only, so finance gets 403 on every existing admin route', () => {
  assert.match(fnBody('requireAdmin'), /role !== 'admin'/);
});

test('the payment mode can only be changed by an admin, and it is audited', () => {
  const r = routes.find((x) => x.method === 'PUT' && x.path === '/api/config/payments');
  assert.ok(r?.admin, 'PUT /api/config/payments must use requireAdmin');
  assert.match(SOURCE, /config\.payments\.mode_changed/);
  assert.match(SOURCE, /PRIMEPAY_NOT_CONFIGURED/, 'online/both must be refused when PrimePay is not configured');
  const g = routes.find((x) => x.method === 'GET' && x.path === '/api/payments/mode');
  assert.ok(g?.user && !g.admin, 'GET /api/payments/mode is for any signed-in user');
});

test('PrimePay initiate/status/card routes are refused when the mode is manual', () => {
  for (const [m, p] of [['POST', '/api/payments/mobile-money/initiate'], ['GET', '/api/payments/mobile-money/status'], ['POST', '/api/payments/initiate-card']]) {
    const line = SOURCE.split('\n').find((l) => l.startsWith(`app.${m.toLowerCase()}('${p}'`)) || '';
    assert.match(line, /requirePrimePayMode/, `${m} ${p} must use requirePrimePayMode`);
  }
});

test('PrimePay callbacks check credentials first, then ignore the payload in manual mode', () => {
  for (const p of ['/api/payments/mobile-money/callback', '/api/payments/card/callback']) {
    const body = SOURCE.split(`app.post('${p}'`)[1]?.slice(0, 700) ?? '';
    const auth = body.indexOf('callbackAuthorised');
    const mode = body.indexOf('primePayAllowed');
    assert.ok(auth > -1 && mode > auth, `${p}: credentials must be checked before the mode`);
    assert.match(body, /ignored: true/);
  }
});

const route = (method, path) => routes.find((x) => x.method === method && x.path === path);

test('finance-only routes: record, confirm, reject and member search use requireFinance (admins cannot)', () => {
  for (const [m, p] of [['POST', '/api/payments/record'], ['POST', '/api/payments/:id/confirm'], ['POST', '/api/payments/:id/reject'], ['GET', '/api/payments/member-search']]) {
    const r = route(m, p);
    assert.ok(r?.finance && !r.admin, `${m} ${p} must use requireFinance and not requireAdmin`);
  }
});

test('admin-only routes: cancel, finance accounts and manual changes use requireAdmin (finance cannot)', () => {
  for (const [m, p] of [['POST', '/api/payments/:id/cancel'], ['GET', '/api/payments/manual-changes'], ['GET', '/api/finance-accounts'], ['POST', '/api/finance-accounts']]) {
    const r = route(m, p);
    assert.ok(r?.admin && !r.finance, `${m} ${p} must use requireAdmin`);
  }
});

test('read-only payment views (summary, export) are for staff only', () => {
  for (const p of ['/api/payments/summary', '/api/payments/export']) assert.ok(route('GET', p)?.staff, `${p} must use requireStaff`);
});

test('requireFinance/requireStaff are used ONLY on payment routes, so finance cannot reach members, documents, applications, audit, backups, settings, announcements or stats', () => {
  // Besides payments, staff routes may only touch the staff member's OWN account (two-step sign-in, e-mail choices)
  // or READ the organisation settings (renewal window, financial year). Nothing else is open to finance.
  const OWN_ACCOUNT = new Set(['GET /api/auth/2fa/status', 'POST /api/auth/2fa/setup', 'POST /api/auth/2fa/enable', 'POST /api/auth/2fa/disable',
    'GET /api/me/notification-settings', 'PUT /api/me/notification-settings', 'GET /api/config/org']);
  for (const r of routes.filter((x) => x.finance || x.staff)) {
    assert.ok(r.path.startsWith('/api/payments') || OWN_ACCOUNT.has(`${r.method} ${r.path}`), `${r.method} ${r.path} must not be open to finance`);
  }
});

test('payment list: members are pinned to their own payments, staff may filter', () => {
  const body = SOURCE.split("app.get('/api/payments', authenticateToken")[1]?.slice(0, 1400) ?? '';
  assert.match(body, /You can only view your own payments/);
  assert.match(body, /userId: requester\.id/);
});

test('confirming is atomic and idempotent: it claims the row first, inside a transaction', () => {
  const svc = fs.readFileSync(new URL('../src/paymentService.ts', import.meta.url), 'utf8');
  assert.match(svc, /updateMany\(\{ where: \{ id: paymentId, status: 'reported', source: 'manual' \}/);
  assert.match(SOURCE, /prisma\.\$transaction\(work\)/);
  assert.match(SOURCE, /confirmInTx\(tx, /);
});

test('administrators cannot record payments through the old override route, and the override needs a reason', () => {
  const body = SOURCE.split("app.post('/api/subscriptions', requireAdmin")[1]?.slice(0, 1600) ?? '';
  assert.match(body, /Payments are recorded by Finance/);
  assert.match(body, /overrideReason\.length < 5/);
  assert.ok(!/prisma\.payment\.create/.test(body), 'the override route must not create payments');
});

test('cancel keeps the row and frees the reference; reject frees it too', () => {
  const cancel = SOURCE.split("app.post('/api/payments/:id/cancel'")[1]?.slice(0, 1500) ?? '';
  assert.match(cancel, /status: 'cancelled'/);
  assert.match(cancel, /referenceKey: null/);
  assert.ok(!/payment\.delete/.test(cancel), 'money is never deleted');
  const reject = SOURCE.split("app.post('/api/payments/:id/reject'")[1]?.slice(0, 1500) ?? '';
  assert.match(reject, /referenceKey: null/);
});

test('CSV export neutralises spreadsheet formulas', () => {
  assert.match(SOURCE, /\^\[=\+\\-@\\t\\r\]/);
});

test('every record, confirm, reject, cancel and finance-account creation is audit-logged', () => {
  for (const a of ['payment.recorded', 'payment.confirmed', 'payment.rejected', 'payment.cancelled', 'finance.account.created', 'subscription.override']) {
    assert.ok(SOURCE.includes(`'${a}'`), `${a} must be written to the audit log`);
  }
});

test('approval starts a held registration payment', () => {
  assert.match(SOURCE, /activateHeldRegistrationPayment\(memberRecord\.id/);
});

test('member routes: due and report are for signed-in members; report is rate-limited and takes the file through the hardened upload', () => {
  const rep = route('POST', '/api/payments/report');
  assert.ok(rep?.user && !rep.admin && !rep.finance, 'POST /api/payments/report is for signed-in members');
  const line = SOURCE.split('\n').find((l) => l.startsWith("app.post('/api/payments/report'")) || '';
  assert.match(line, /reportLimiter/);
  assert.match(line, /handleDocumentUpload/);
  assert.ok(route('GET', '/api/payments/due')?.user);
});

test('reporting a payment: staff refused, mode enforced, proof required and checked, duplicates and below-fee refused', () => {
  const body = SOURCE.split("app.post('/api/payments/report'")[1]?.slice(0, 6500) ?? '';
  assert.match(body, /Staff accounts do not report payments/);
  assert.match(body, /memberReportAllowed/);
  assert.match(body, /Proof of payment is required/);
  assert.match(body, /fileLooksLike\(req\.file\.path/);
  assert.match(body, /DUPLICATE_REFERENCE/);
  assert.match(body, /AMOUNT_BELOW_FEE/);
  assert.match(body, /MAX_OPEN_REPORTS/);
  assert.match(body, /status: 'reported'/);
  assert.ok(!/activateSubscription|membershipStatus: 'active'/.test(body), 'a report must never activate anything');
  assert.match(body, /requester\.id/, 'the member is always taken from the verified token');
});

test('payment proofs: only finance/admin/owner can open them; finance only proofs attached to a payment; never ID documents', () => {
  assert.match(SOURCE, /requester\.role === 'finance' && proofIds\.has\(d\.id\)/);
  assert.match(SOURCE, /who\.role === 'finance' && owner\?\.type === 'payment_proof'/);
  assert.match(SOURCE, /proofDocumentId: req\.params\.id/);
  assert.match(SOURCE, /String\(type\) === 'payment_proof'/, 'the generic upload route must refuse the proof type');
  assert.match(SOURCE, /type: \{ not: 'payment_proof' \}/, 'proofs stay out of the KYC document list');
});

test('members never receive internal payment fields', () => {
  const block = (SOURCE.split('Members see their own payments, without internal fields')[1] ?? '').split('})));')[0];
  assert.ok(block.length > 100, 'could not find the member payment mapping');
  for (const secret of ['recordedById', 'confirmedById', 'referenceKey', 'note:', 'cancelReason', 'proofDocumentId', 'feeDue']) {
    assert.ok(!block.includes(secret), `${secret} must not be sent to members`);
  }
});

test('members and finance are emailed on report, confirmation and "not found"', () => {
  for (const fn of ['paymentReportedEmail(', 'paymentConfirmedEmail(', 'paymentNotFoundEmail(', 'financePaymentReportedEmail(']) {
    assert.ok(SOURCE.includes(fn), `${fn} must be used`);
  }
  assert.match(SOURCE, /financeNotifiedAt/);
});

test('a member cannot use "activate from payment" to start a membership from a manual payment', () => {
  const body = SOURCE.split("app.post('/api/subscriptions/activate-from-payment'")[1]?.slice(0, 2200) ?? '';
  assert.match(body, /source: 'online'/);
});

test('finance and admin staff accounts are never counted as members', () => {
  assert.match(SOURCE, /role: \{ notIn: \['admin', 'finance'\] \}/);
  assert.ok(!/role: \{ not: 'admin' \}/.test(SOURCE), "no query may use role: { not: 'admin' } (finance would count as a member)");
});

test('creating members is admin-only and cannot set a role', () => {
  const r = routes.find((x) => x.method === 'POST' && x.path === '/api/members');
  assert.ok(r?.admin, 'POST /api/members must use requireAdmin');
  const fields = SOURCE.match(/MEMBER_CREATE_FIELDS = \[([\s\S]*?)\] as const/)?.[1] ?? '';
  assert.ok(!/'role'/.test(fields), "'role' must not be an allowed field when creating members");
});

test('registration never reads a role from the request', () => {
  assert.match(SOURCE, /const role = 'member';/);
});

test('CORS is restricted, never open to every site', () => {
  assert.ok(!/app\.use\(cors\(\)\)/.test(SOURCE), 'app.use(cors()) allows every website');
  assert.match(SOURCE, /allowedOrigins/);
});

test('raw error text is not sent to the browser', () => {
  assert.ok(!/res\.status\(500\)\.json\(\{ error: String\(/.test(SOURCE), 'use publicError(err) instead of String(err)');
});

test('user records sent to the browser never include credentials or two-factor secrets', () => {
  const m = SOURCE.match(/const publicUser = \(u: any\) => \{[\s\S]*?\n\};/);
  assert.ok(m, 'publicUser helper not found');
  for (const field of ['password', 'resetToken', 'tokenValidAfter', 'totpSecret', 'totpRecoveryCodes']) {
    assert.ok(m[0].includes(field), `publicUser must strip ${field}`);
  }
  // prisma.user.update(...) results must go through publicUser before they are returned
  assert.ok(!/const updated = await prisma\.user\.update\([\s\S]{0,200}?\}\);\s*res\.json\(updated\)/.test(SOURCE), 'a raw user row is returned to the browser');
});

test('the session token is never accepted from a URL', () => {
  assert.ok(!/req\.query\.token/.test(SOURCE), 'session tokens in URLs leak into logs and history');
});

test('tokens are verified with issuer, audience and algorithm', () => {
  assert.match(SOURCE, /algorithms: \['HS256'\]/);
  assert.match(SOURCE, /issuer: JWT_ISSUER, audience: JWT_AUDIENCE/);
});

test('reset tokens are stored hashed, never raw', () => {
  assert.ok(!/resetToken: token\b/.test(SOURCE), 'store hashToken(token)');
  assert.match(SOURCE, /resetToken: hashToken\(/);
});

test('payment callbacks use the fail-closed check and no plain string comparison', () => {
  assert.ok(!/data\.username !== PRIMEPAY_CALLBACK_USERNAME/.test(SOURCE));
  assert.match(SOURCE, /callbackAuthorised\(data\)/);
});

test('audit entries take the actor from the login token, not the request body', () => {
  assert.ok(!/req\.body\.admin(Id|Name|Email)/.test(SOURCE));
});

test('uploads are checked by content and stored under generated names', () => {
  assert.match(SOURCE, /fileLooksLike\(/);
  assert.match(SOURCE, /crypto\.randomBytes\(12\)/);
});

test('no hard-coded credentials in the seed script', () => {
  const seed = fs.readFileSync(path.join(here, '../src/seedAdmins.ts'), 'utf8');
  assert.ok(!/Misa#/.test(seed));
});

// ── Part 2: live checks (only when a server answers) ─────────────────────────────────────────────
const BASE = process.env.SECURITY_TEST_BASE_URL || 'http://localhost:3002';
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE);
const writesAllowed = isLocal || process.env.ALLOW_TEST_WRITES === '1';
let up = false;
let member = null;

const call = (p, { method = 'GET', token, body, headers = {} } = {}) =>
  fetch(BASE + p, {
    method,
    headers: { ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

before(async () => {
  try {
    up = (await fetch(BASE + '/api/membership-config')).status < 500;
    if (up && writesAllowed) {
      const email = `sec-test-${Date.now()}@example.com`;
      const r = await call('/api/auth/register', { method: 'POST', body: { email, password: 'TestPassw0rd!x', firstName: 'Sec', lastName: 'Test', role: 'admin', membershipCategory: 'individual' } });
      member = { status: r.status, ...(await r.json()) };
    }
  } catch { up = false; }
});

const live = (name, fn) => test(name, async (t) => {
  if (!up) return t.skip(`no server answering at ${BASE}`);
  if (!member?.token) return t.skip('could not create the throwaway test member (writes not allowed?)');
  await fn(t);
});

live('registering with role "admin" still produces a plain member', () => {
  assert.equal(member.user?.role, 'member');
});

const adminGets = routes.filter((r) => r.admin && r.method === 'GET' && !r.path.includes(':') && !r.path.includes('*'));

live('without a token every admin GET route refuses (401/403)', async () => {
  for (const r of adminGets) {
    const res = await call(r.path);
    assert.ok([401, 403].includes(res.status), `${r.method} ${r.path} answered ${res.status} without a token`);
  }
});

live('with an ordinary member token every admin GET route answers 403', async () => {
  for (const r of adminGets) {
    const res = await call(r.path, { token: member.token });
    assert.equal(res.status, 403, `${r.method} ${r.path} answered ${res.status} for a member`);
  }
});

live('a member cannot create members, delete members or read the audit log', async () => {
  assert.equal((await call('/api/members', { method: 'POST', token: member.token, body: { email: 'x@example.com', firstName: 'x', lastName: 'x', role: 'admin' } })).status, 403);
  assert.equal((await call('/api/members/00000000-0000-0000-0000-000000000000', { method: 'DELETE', token: member.token })).status, 403);
  assert.equal((await call('/api/audit', { token: member.token })).status, 403);
  assert.equal((await call('/api/audit', { method: 'DELETE', token: member.token })).status, 403);
});

live("a member cannot read someone else's records", async () => {
  const other = '00000000-0000-0000-0000-000000000000';
  assert.equal((await call(`/api/members/${other}`, { token: member.token })).status, 403);
  assert.equal((await call(`/api/subscriptions/current?userId=${other}`, { token: member.token })).status, 403);
  assert.equal((await call(`/api/certificates/current?userId=${other}`, { token: member.token })).status, 403);
  assert.equal((await call(`/api/payments?userId=${other}`, { token: member.token })).status, 403);
});

live('announcements and document files need a login', async () => {
  assert.equal((await call('/api/announcements')).status, 401);
  assert.equal((await call('/api/documents/file/00000000-0000-0000-0000-000000000000')).status, 401);
  assert.equal((await call('/api/documents/file/00000000-0000-0000-0000-000000000000?token=abc')).status, 401); // old ?token= form is gone
});

live('payment callbacks refuse empty or missing credentials', async () => {
  for (const p of ['/api/payments/mobile-money/callback', '/api/payments/card/callback']) {
    const res = await call(p, { method: 'POST', body: { username: '', password: '', order_id: 'x', final_status: 300 } });
    assert.equal(res.status, 401, `${p} accepted empty credentials`);
  }
});

live('a file that is not really a PDF is rejected even if it claims to be one', async () => {
  const fd = new FormData();
  fd.append('file', new Blob(['<html><script>alert(1)</script></html>'], { type: 'application/pdf' }), 'evil.pdf');
  fd.append('userId', member.user.id);
  const res = await call('/api/documents/upload', { method: 'POST', token: member.token, body: fd });
  assert.equal(res.status, 400);
});

live('other websites get no CORS permission', async () => {
  const res = await call('/api/membership-config', { headers: { Origin: 'https://evil.example' } });
  assert.equal(res.headers.get('access-control-allow-origin'), null);
});

live('security headers are present and nothing advertises the framework', async () => {
  const res = await call('/api/membership-config');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-powered-by'), null);
  assert.match(res.headers.get('cache-control') || '', /no-store/);
});

live('malformed JSON gets a clean 400 with no stack trace', async () => {
  const res = await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' });
  const text = await res.text();
  assert.equal(res.status, 400);
  assert.ok(!/SyntaxError|node_modules|\bat .*\(.*:\d+:\d+\)/.test(text));
});

live('unknown API paths answer with JSON 404', async () => {
  const res = await call('/api/definitely-not-a-route');
  assert.equal(res.status, 404);
  assert.match(res.headers.get('content-type') || '', /json/);
});

live('login is rate limited (opt-in: it locks YOUR IP out for 15 minutes)', async (t) => {
  if (process.env.RUN_RATE_LIMIT_TEST !== '1') return t.skip('set RUN_RATE_LIMIT_TEST=1 to run');
  let limited = false;
  for (let i = 0; i < 14 && !limited; i++) {
    limited = (await call('/api/auth/login', { method: 'POST', body: { email: 'nobody@example.com', password: 'wrong-password' } })).status === 429;
  }
  assert.ok(limited, 'no 429 after 14 failed logins');
});

// ── Part 2b: payments, finance role and payment mode (live) ─────────────────────────────────────
// Member-token checks run with the throwaway member. The finance/admin checks are opt-in because they need real
// local accounts:  SECURITY_TEST_FINANCE_EMAIL / _PASSWORD  and  SECURITY_TEST_ADMIN_EMAIL / _PASSWORD
// (an admin WITHOUT two-step sign-in). The full money flow additionally needs SECURITY_TEST_PAYMENT_FLOW=1 and
// SECURITY_TEST_MEMBER_EMAIL, the email of an APPROVED local member. It records real payments, so it is local only.
const staffToken = async (prefix) => {
  const email = process.env[`SECURITY_TEST_${prefix}_EMAIL`];
  const password = process.env[`SECURITY_TEST_${prefix}_PASSWORD`];
  if (!email || !password) return null;
  const r = await call('/api/auth/login', { method: 'POST', body: { email, password } });
  const j = await r.json().catch(() => ({}));
  return j.token || null;
};
const liveStaff = (name, fn) => test(name, async (t) => {
  if (!up) return t.skip(`no server answering at ${BASE}`);
  if (!isLocal) return t.skip('finance/admin checks only run against localhost');
  const finance = await staffToken('FINANCE');
  const admin = await staffToken('ADMIN');
  if (!finance || !admin) return t.skip('set SECURITY_TEST_FINANCE_* and SECURITY_TEST_ADMIN_* to run this');
  await fn({ finance, admin, t });
});

live('an ordinary member gets 403 on every finance/staff payment route, and cannot cancel or change the mode', async () => {
  const dummy = '00000000-0000-0000-0000-000000000000';
  for (const [method, p] of [['POST', '/api/payments/record'], ['GET', '/api/payments/member-search?q=ab'], ['GET', '/api/payments/summary'], ['GET', '/api/payments/export'],
    ['POST', `/api/payments/${dummy}/confirm`], ['POST', `/api/payments/${dummy}/reject`], ['POST', `/api/payments/${dummy}/cancel`], ['GET', '/api/payments/manual-changes'],
    ['GET', '/api/finance-accounts'], ['POST', '/api/finance-accounts']]) {
    const res = await call(p, { method, token: member.token, body: method === 'POST' ? {} : undefined });
    assert.equal(res.status, 403, `${method} ${p} answered ${res.status} for a member`);
  }
  assert.equal((await call('/api/config/payments', { method: 'PUT', token: member.token, body: { mode: 'manual', reason: 'security test' } })).status, 403);
});

live('the payment mode is readable by a member but does not reveal whether PrimePay is configured', async () => {
  const res = await call('/api/payments/mode', { token: member.token });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.ok(['manual', 'online', 'both'].includes(body.mode));
  assert.ok(!('primePayConfigured' in body), 'only the administrator is told this');
  assert.equal((await call('/api/payments/mode')).status, 401);
});

live('manual mode: PrimePay initiate/status/card are refused with 409 and callbacks are acknowledged but ignored', async () => {
  const mode = (await (await call('/api/payments/mode', { token: member.token })).json()).mode;
  if (mode !== 'manual') return; // the other modes are covered by the unit tests; this check is for the default
  assert.equal((await call('/api/payments/mobile-money/initiate', { method: 'POST', token: member.token, body: { tier: 'bronze' } })).status, 409);
  assert.equal((await call('/api/payments/mobile-money/status?reference=x', { token: member.token })).status, 409);
  assert.equal((await call('/api/payments/initiate-card', { method: 'POST', token: member.token, body: { tier: 'bronze' } })).status, 409);
  // callbacks with no credentials are still refused (never reaches the mode check)
  assert.equal((await call('/api/payments/mobile-money/callback', { method: 'POST', body: {} })).status, 401);
});

live('online mode: a member report is refused with 409 (only checked when the server is in online mode)', async () => {
  const mode = (await (await call('/api/payments/mode', { token: member.token })).json()).mode;
  if (mode !== 'online') return;
  const form = new FormData();
  form.append('amount', '100'); form.append('receivedAt', new Date().toISOString().slice(0, 10)); form.append('method', 'bank_transfer'); form.append('reference', 'SEC-ONLINE-TEST');
  assert.equal((await call('/api/payments/report', { method: 'POST', token: member.token, body: form })).status, 409);
});

live('reporting a payment needs proof, a valid file, and an approved application', async () => {
  const mode = (await (await call('/api/payments/mode', { token: member.token })).json()).mode;
  if (mode === 'online') return;
  const noFile = new FormData();
  noFile.append('amount', '100'); noFile.append('receivedAt', new Date().toISOString().slice(0, 10)); noFile.append('method', 'bank_transfer'); noFile.append('reference', 'SEC-NOFILE-TEST');
  assert.equal((await call('/api/payments/report', { method: 'POST', token: member.token, body: noFile })).status, 400, 'no proof must be refused');
  const fake = new FormData();
  fake.append('file', new Blob(['this is not a pdf'], { type: 'application/pdf' }), 'proof.pdf');
  fake.append('amount', '100'); fake.append('receivedAt', new Date().toISOString().slice(0, 10)); fake.append('method', 'bank_transfer'); fake.append('reference', 'SEC-FAKEFILE-TEST');
  assert.equal((await call('/api/payments/report', { method: 'POST', token: member.token, body: fake })).status, 400, 'a fake PDF must be refused');
  assert.equal((await call('/api/payments/report', { method: 'POST', body: noFile })).status, 401);
});

live("a member cannot open another person's document or payment proof", async () => {
  const other = '00000000-0000-0000-0000-000000000000';
  const res = await call(`/api/documents/file/${other}`, { token: member.token });
  assert.ok([403, 404].includes(res.status), `answered ${res.status}`);
  const links = await call('/api/documents/links', { method: 'POST', token: member.token, body: { ids: [other] } });
  assert.ok(links.status === 200 ? Object.keys((await links.json()).links ?? {}).length === 0 : [400, 403, 404].includes(links.status));
});

liveStaff('finance gets 403 on every admin route (members, documents, applications, audit, backups, settings, announcements, stats)', async ({ finance }) => {
  for (const r of adminGets) {
    const res = await call(r.path, { token: finance });
    assert.equal(res.status, 403, `${r.method} ${r.path} answered ${res.status} for finance`);
  }
});

liveStaff('admin gets 403 on record, confirm, reject and member search (finance only)', async ({ admin }) => {
  const dummy = '00000000-0000-0000-0000-000000000000';
  assert.equal((await call('/api/payments/record', { method: 'POST', token: admin, body: {} })).status, 403);
  assert.equal((await call(`/api/payments/${dummy}/confirm`, { method: 'POST', token: admin, body: {} })).status, 403);
  assert.equal((await call(`/api/payments/${dummy}/reject`, { method: 'POST', token: admin, body: { reason: 'security test' } })).status, 403);
  assert.equal((await call('/api/payments/member-search?q=ab', { token: admin })).status, 403);
});

liveStaff('admin and finance can both read payments; cancel needs a reason; PrimePay cannot be chosen when it is not configured', async ({ finance, admin }) => {
  assert.equal((await call('/api/payments', { token: finance })).status, 200);
  assert.equal((await call('/api/payments', { token: admin })).status, 200);
  assert.equal((await call('/api/payments/summary', { token: finance })).status, 200);
  const dummy = '00000000-0000-0000-0000-000000000000';
  assert.equal((await call(`/api/payments/${dummy}/cancel`, { method: 'POST', token: admin, body: {} })).status, 400, 'a reason is required');
  const info = await (await call('/api/payments/mode', { token: admin })).json();
  assert.equal(typeof info.primePayConfigured, 'boolean');
  if (!info.primePayConfigured) {
    const res = await call('/api/config/payments', { method: 'PUT', token: admin, body: { mode: 'online', reason: 'security test' } });
    assert.equal(res.status, 409, 'online must be refused when PrimePay is not configured');
    assert.equal((await (await call('/api/payments/mode', { token: admin })).json()).mode, info.mode, 'a refused switch changes nothing');
  }
  const other = info.mode === 'manual' ? 'both' : 'manual';
  assert.equal((await call('/api/config/payments', { method: 'PUT', token: admin, body: { mode: other } })).status, 400, 'a mode change without a reason must be refused');
  assert.equal((await (await call('/api/payments/mode', { token: admin })).json()).mode, info.mode, 'a refused change leaves the mode as it was');
});

const flowOn = process.env.SECURITY_TEST_PAYMENT_FLOW === '1' && !!process.env.SECURITY_TEST_MEMBER_EMAIL;
liveStaff('money flow (local only, records real test payments): below fee refused, duplicate refused, confirm twice harmless, cancel frees the reference, mode untouched', async ({ finance, admin, t }) => {
  if (!flowOn) return t.skip('set SECURITY_TEST_PAYMENT_FLOW=1 and SECURITY_TEST_MEMBER_EMAIL (an approved local member) to run this');
  const modeBefore = (await (await call('/api/payments/mode', { token: admin })).json()).mode;
  const found = await (await call(`/api/payments/member-search?q=${encodeURIComponent(process.env.SECURITY_TEST_MEMBER_EMAIL)}`, { token: finance })).json();
  assert.ok(found.length >= 1, 'the test member was not found');
  const m = found[0];
  const allowedKeys = ['id', 'firstName', 'lastName', 'email', 'memberNumber', 'membershipCategory', 'membershipTier', 'membershipStatus', 'isAssociate', 'applicationApproved', 'amountDue', 'suggestedKind'];
  assert.deepEqual(Object.keys(m).sort(), allowedKeys.sort(), 'finance search must return only the limited fields');
  assert.ok(m.amountDue > 0, 'the test member needs a configured fee');
  const rec = (amount, reference) => call('/api/payments/record', { method: 'POST', token: finance, body: { userId: m.id, kind: m.suggestedKind, amount, receivedAt: new Date().toISOString().slice(0, 10), method: 'bank_transfer', reference } });
  const ref = `SEC-FLOW-${Date.now()}`;
  assert.equal((await rec(m.amountDue - 1, ref)).status, 422, 'below the fee must be refused');
  const ok = await rec(m.amountDue, ref);
  assert.equal(ok.status, 201);
  const first = (await ok.json()).payment;
  assert.match(first.receiptNumber, /^RCT-\d{4}-\d{4,}$/);
  assert.equal((await rec(m.amountDue, ref)).status, 409, 'the same reference must be refused');
  assert.equal((await rec(m.amountDue, ref.toLowerCase())).status, 409, 'case must not make a duplicate look new');
  const again = await call(`/api/payments/${first.id}/confirm`, { method: 'POST', token: finance, body: {} });
  assert.equal(again.status, 200);
  assert.equal((await again.json()).alreadyConfirmed, true, 'confirming twice must change nothing');
  const cancel = await call(`/api/payments/${first.id}/cancel`, { method: 'POST', token: admin, body: { reason: 'security test clean-up' } });
  assert.equal(cancel.status, 200);
  const list = await (await call(`/api/payments?q=${encodeURIComponent(ref)}`, { token: admin })).json();
  assert.ok(list.some((p) => p.id === first.id && p.status === 'cancelled'), 'a cancelled payment stays in the list');
  const reuse = await rec(m.amountDue, ref);
  assert.equal(reuse.status, 201, 'cancelling frees the reference');
  const second = (await reuse.json()).payment;
  await call(`/api/payments/${second.id}/cancel`, { method: 'POST', token: admin, body: { reason: 'security test clean-up' } });
  assert.equal((await (await call('/api/payments/mode', { token: admin })).json()).mode, modeBefore, 'the payment mode must not change');
});

test('application decisions are atomic, happen once, and take the admin from the session', () => {
  for (const route of ['approve', 'reject', 'request-info', 'under-review', 'reactivate']) {
    const body = SOURCE.split(`app.post('/api/applications/:id/${route}'`)[1]?.split('\n});\n')[0] ?? '';
    assert.ok(body.includes('$transaction'), `${route} must run in one transaction`);
    assert.ok(/registrationapplication\.updateMany\(\{\s*where: \{ id: req\.params\.id, status:/.test(body), `${route} must claim the application by its current status`);
    assert.ok(!/req\.body\.(approvedBy|rejectedBy|reactivatedBy)/.test(body), `${route} must not trust an actor id from the browser`);
  }
});

test('organisation settings: only admins change them, every change is audited, admins cannot lock themselves out', () => {
  const put = SOURCE.split("app.put('/api/config/org', requireAdmin")[1]?.split('\n});\n')[0] ?? '';
  assert.ok(put.length > 0, 'PUT /api/config/org must use requireAdmin');
  assert.match(put, /validateOrgSettings/);
  assert.match(put, /config\.org\.updated/);
  assert.match(put, /Turn on your own two-step sign-in/);
});

test('deactivated finance accounts and the two-step policy are enforced on every request, not just hidden', () => {
  const auth = SOURCE.split('const authenticateToken =')[1]?.split('\n};\n')[0] ?? '';
  assert.match(auth, /ACCOUNT_DEACTIVATED/);
  assert.match(auth, /TWO_FACTOR_SETUP_REQUIRED/);
  const deact = SOURCE.split("app.post('/api/finance-accounts/:id/deactivate', requireAdmin")[1]?.split('\n});\n')[0] ?? '';
  assert.match(deact, /tokenValidAfter: new Date\(\)/);
});

test('payment methods: only admins change them, every change is audited, members see only enabled ones', () => {
  for (const [m, path] of [['GET', '/api/config/payment-accounts'], ['POST', '/api/config/payment-accounts'], ['PUT', '/api/config/payment-accounts/:id'],
    ['DELETE', '/api/config/payment-accounts/:id'], ['PUT', '/api/config/payment-accounts/order'], ['PUT', '/api/config/payment-accounts/:id/logo'], ['DELETE', '/api/config/payment-accounts/:id/logo']]) {
    const r = routes.find((x) => x.method === m && x.path === path);
    assert.ok(r && r.admin, `${m} ${path} must use requireAdmin`);
  }
  for (const action of ['config.payment_account.added', 'config.payment_account.updated', 'config.payment_account.removed', 'config.payment_account.logo']) {
    assert.ok(SOURCE.includes(`'${action}'`), `${action} must be audited`);
  }
  const list = SOURCE.split("app.get('/api/payments/accounts', authenticateToken")[1]?.split('\n});\n')[0] ?? '';
  assert.match(list, /filter\(\(a\) => a\.enabled\)/);
  const logo = SOURCE.split("app.get('/api/payments/accounts/:id/logo'")[1]?.split('\n});\n')[0] ?? '';
  assert.match(logo, /a\.enabled/);
  assert.match(logo, /nosniff/);
  assert.match(logo, /parseLogo/);
  // the stored list is changed under a row lock (two admins cannot overwrite each other)
  assert.match(SOURCE, /FOR UPDATE/);
});

test('a member report takes the method from MISA\'s stored account, and a different amount needs a reason', () => {
  const report = SOURCE.split("app.post('/api/payments/report'")[1]?.split('\n});\n')[0] ?? '';
  assert.match(report, /readPaymentAccounts\(\)\)\.filter\(\(a\) => a\.enabled\)/);
  assert.match(report, /methodDetailFor\(account\)/);
  assert.match(report, /AMOUNT_REASON_REQUIRED/);
});
