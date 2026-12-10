import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPaymentToMembership, confirmInTx, ApiError } from '../src/paymentService';

// A tiny in-memory stand-in for the Prisma transaction object: just the calls the money core makes.
type Row = Record<string, any>;
const makeDb = () => {
  const users: Row[] = []; const subs: Row[] = []; const pays: Row[] = [];
  const match = (row: Row, where: Row): boolean => Object.entries(where).every(([k, v]) => {
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      if ('in' in v) return v.in.includes(row[k]);
      if ('startsWith' in v) return String(row[k] ?? '').startsWith(v.startsWith);
      return false;
    }
    return row[k] === v;
  });
  const withUser = (p: Row, include: any) => (include?.user ? { ...p, user: users.find((u) => u.id === p.userId) } : { ...p });
  const tx: any = {
    payment: {
      updateMany: async ({ where, data }: any) => { const hit = pays.filter((p) => match(p, where)); hit.forEach((p) => Object.assign(p, data)); return { count: hit.length }; },
      findUnique: async ({ where, include }: any) => { const p = pays.find((x) => x.id === where.id); return p ? withUser(p, include) : null; },
      findMany: async ({ where }: any) => pays.filter((p) => match(p, where)).map((p) => ({ ...p })),
      update: async ({ where, data, include }: any) => { const p = pays.find((x) => x.id === where.id)!; Object.assign(p, data); return withUser(p, include); },
    },
    subscription: {
      findFirst: async ({ where }: any) => subs.filter((s) => match(s, where)).sort((a, b) => b.endDate - a.endDate)[0] ?? null,
      update: async ({ where, data }: any) => { const s = subs.find((x) => x.id === where.id)!; Object.assign(s, data); return s; },
      create: async ({ data }: any) => { subs.push({ ...data }); return data; },
    },
    user: {
      count: async ({ where }: any) => users.filter((u) => match(u, where)).length,
      findMany: async ({ where }: any) => users.filter((u) => match(u, where)).map((u) => ({ ...u })),
      update: async ({ where, data }: any) => { const u = users.find((x) => x.id === where.id)!; Object.assign(u, data); return u; },
    },
  };
  return { tx, users, subs, pays };
};

const D = (s: string) => new Date(`${s}T00:00:00.000Z`);
const member = (over: Row = {}) => ({ id: 'u1', registrationStatus: 'approved', membershipTier: 'bronze', membershipStatus: 'pending', memberNumber: null, ...over });
const payment = (over: Row = {}) => ({ id: 'p1', userId: 'u1', amount: 500, status: 'reported', source: 'manual', kind: 'registration', receivedAt: D('2099-01-10'), confirmedAt: null, subscriptionId: null, receiptNumber: null, tier: 'bronze', ...over });
const YEAR = new Date().getFullYear();

test('registration: starts on the date received, issues member number and receipt, activates', async () => {
  const db = makeDb(); db.users.push(member()); db.pays.push(payment());
  const r = await confirmInTx(db.tx, 'p1', 'fin1', 500);
  assert.equal(r.already, false);
  assert.equal(db.pays[0].status, 'completed');
  assert.equal(db.pays[0].confirmedById, 'fin1');
  assert.equal(db.pays[0].receiptNumber, `RCT-${YEAR}-0001`);
  assert.equal(db.subs.length, 1);
  assert.equal(db.subs[0].startDate.toISOString().slice(0, 10), '2099-01-10');
  assert.equal(db.subs[0].endDate.toISOString().slice(0, 10), '2100-01-10');
  assert.equal(db.users[0].membershipStatus, 'active');
  assert.equal(db.users[0].memberNumber, `MZ-${YEAR}-0001`);
  assert.equal(db.pays[0].subscriptionId, db.subs[0].id);
});

test('confirming twice is harmless (idempotent)', async () => {
  const db = makeDb(); db.users.push(member()); db.pays.push(payment());
  await confirmInTx(db.tx, 'p1', 'fin1', 500);
  const again = await confirmInTx(db.tx, 'p1', 'fin2', 500);
  assert.equal(again.already, true);
  assert.equal(db.subs.length, 1);
  assert.equal(db.pays[0].confirmedById, 'fin1', 'the first confirmer is kept');
  assert.equal(db.pays[0].receiptNumber, `RCT-${YEAR}-0001`);
});

test('amount below the fee is refused; exact and over are accepted (over is flagged)', async () => {
  const short = makeDb(); short.users.push(member()); short.pays.push(payment({ amount: 499.99 }));
  await assert.rejects(() => confirmInTx(short.tx, 'p1', 'fin1', 500), (e: any) => e instanceof ApiError && e.status === 422 && e.code === 'AMOUNT_BELOW_FEE');
  const over = makeDb(); over.users.push(member()); over.pays.push(payment({ amount: 650 }));
  await confirmInTx(over.tx, 'p1', 'fin1', 500);
  assert.equal(over.pays[0].overpaidBy, 150);
  assert.equal(over.pays[0].feeDue, 500);
});

test('no fee configured: refused with a clear message', async () => {
  const db = makeDb(); db.users.push(member()); db.pays.push(payment());
  await assert.rejects(() => confirmInTx(db.tx, 'p1', 'fin1', null), (e: any) => e instanceof ApiError && e.status === 422);
});

test('online (PrimePay) payments cannot be confirmed by hand; cancelled/rejected ones cannot either', async () => {
  for (const over of [{ source: 'online' }, { status: 'cancelled' }, { status: 'rejected' }]) {
    const db = makeDb(); db.users.push(member()); db.pays.push(payment(over));
    await assert.rejects(() => confirmInTx(db.tx, 'p1', 'fin1', 500), (e: any) => e instanceof ApiError && e.status === 409);
  }
});

test('receipt numbers are sequential', async () => {
  const db = makeDb(); db.users.push(member(), member({ id: 'u2' }));
  db.pays.push(payment(), payment({ id: 'p2', userId: 'u2' }));
  await confirmInTx(db.tx, 'p1', 'fin1', 500);
  await confirmInTx(db.tx, 'p2', 'fin1', 500);
  assert.deepEqual(db.pays.map((p) => p.receiptNumber), [`RCT-${YEAR}-0001`, `RCT-${YEAR}-0002`]);
  assert.deepEqual(db.users.map((u) => u.memberNumber), [`MZ-${YEAR}-0001`, `MZ-${YEAR}-0002`]);
});

test('early renewal keeps the unused days: end = current end + 1 year', async () => {
  const db = makeDb(); db.users.push(member({ membershipStatus: 'active', memberNumber: 'MZ-2025-0003' }));
  db.subs.push({ id: 's1', userId: 'u1', status: 'active', startDate: D('2098-12-31'), endDate: D('2099-12-31'), tier: 'bronze' });
  db.pays.push(payment({ kind: 'renewal', receivedAt: D('2099-09-22') }));
  await confirmInTx(db.tx, 'p1', 'fin1', 500);
  assert.equal(db.subs.length, 1, 'the existing subscription is extended, not replaced');
  assert.equal(db.subs[0].endDate.toISOString().slice(0, 10), '2100-12-31');
  assert.equal(db.subs[0].status, 'active');
  assert.equal(db.users[0].memberNumber, 'MZ-2025-0003', 'member number never changes');
});

test('late renewal of an expired membership starts from the payment date', async () => {
  const db = makeDb(); db.users.push(member({ membershipStatus: 'expired', memberNumber: 'MZ-2020-0001' }));
  db.subs.push({ id: 's1', userId: 'u1', status: 'expired', startDate: D('2099-01-01'), endDate: D('2099-06-01'), tier: 'bronze' });
  db.pays.push(payment({ kind: 'renewal', receivedAt: D('2099-08-15') }));
  await confirmInTx(db.tx, 'p1', 'fin1', 500);
  assert.equal(db.subs[0].endDate.toISOString().slice(0, 10), '2100-08-15');
  assert.equal(db.subs[0].status, 'active');
  assert.equal(db.users[0].membershipStatus, 'active');
});

test('back-filled payment from long ago: recorded, but the membership shows as expired', async () => {
  const db = makeDb(); db.users.push(member());
  db.pays.push(payment({ receivedAt: D('2020-03-01') }));
  await confirmInTx(db.tx, 'p1', 'fin1', 500);
  assert.equal(db.subs[0].endDate.toISOString().slice(0, 10), '2021-03-01');
  assert.equal(db.subs[0].status, 'expired');
  assert.equal(db.users[0].membershipStatus, 'expired');
});

test('registration before approval is HELD, then starts when the application is approved', async () => {
  const db = makeDb(); db.users.push(member({ registrationStatus: 'submitted' })); db.pays.push(payment({ receivedAt: D('2099-02-01') }));
  const r = await confirmInTx(db.tx, 'p1', 'fin1', 500);
  assert.equal(r.applied?.held, true);
  assert.equal(db.pays[0].status, 'completed');
  assert.equal(db.pays[0].receiptNumber, `RCT-${YEAR}-0001`);
  assert.equal(db.subs.length, 0, 'no membership yet');
  assert.equal(db.users[0].membershipStatus, 'pending');
  // the administrator approves: the held payment starts the membership from the date the money arrived
  db.users[0].registrationStatus = 'approved';
  const applied = await applyPaymentToMembership(db.tx, { id: 'p1', amount: 500, receivedAt: db.pays[0].receivedAt }, db.users[0] as any);
  assert.equal(applied.held, false);
  assert.equal(db.subs[0].startDate.toISOString().slice(0, 10), '2099-02-01');
  assert.equal(db.users[0].membershipStatus, 'active');
  assert.equal(db.pays[0].subscriptionId, db.subs[0].id);
});
