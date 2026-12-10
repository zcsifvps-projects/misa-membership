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
  for (const r of routes.filter((x) => x.finance || x.staff)) {
    assert.ok(r.path.startsWith('/api/payments'), `${r.method} ${r.path} must not be open to finance`);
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
