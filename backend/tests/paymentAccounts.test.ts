import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAccount, parseAccounts, toPublic, parseLogo, reorder, paymentReferenceFor, idPrefixFromReference, methodDetailFor, MAX_LOGO_BYTES } from '../src/paymentAccounts';
import { membershipStateFrom, paymentStateFrom, amountNeedsReason, VERIFIED_NOTICE_DAYS } from '../src/paymentRules';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const dataUrl = (mime: string, b: Buffer) => `data:${mime};base64,${b.toString('base64')}`;

test('bank account needs bank, account name and number; mobile money needs recipient and number', () => {
  assert.equal(validateAccount({ type: 'bank', bankName: 'Zanaco', accountName: '' , accountNumber: '' }).errors.length, 2);
  const ok = validateAccount({ type: 'bank', bankName: ' Zanaco ', accountName: 'MISA  Zambia', accountNumber: '0123456789', branch: 'Cairo Road' });
  assert.equal(ok.errors.length, 0);
  assert.equal(ok.value!.bankName, 'Zanaco');
  assert.equal(ok.value!.accountName, 'MISA Zambia');
  assert.equal(ok.value!.enabled, true);
  const airtel = validateAccount({ type: 'airtel_money', accountName: 'Austen Kayanda', accountNumber: '097 123 4567', bankName: 'ignored' });
  assert.equal(airtel.errors.length, 0);
  assert.equal(airtel.value!.bankName, '');
  assert.match(validateAccount({ type: 'mtn_momo', accountName: 'ZAMBIA MISA', accountNumber: 'call me' }).errors.join(' '), /digits/);
  assert.match(validateAccount({ type: 'nope' }).errors.join(' '), /kind of payment method/);
  assert.match(validateAccount({ type: 'other', accountName: 'x' }).errors.join(' '), /name/);
});

test('editing keeps id, logo and enabled unless sent; type and recipient are stored apart', () => {
  const first = validateAccount({ type: 'airtel_money', accountName: 'Austen Kayanda', accountNumber: '0971234567' }).value!;
  const withLogo = { ...first, logoVersion: 'abc', enabled: false };
  const edited = validateAccount({ accountName: 'New Person' }, withLogo).value!;
  assert.equal(edited.id, first.id);
  assert.equal(edited.type, 'airtel_money');
  assert.equal(edited.logoVersion, 'abc');
  assert.equal(edited.enabled, false);
  assert.equal(edited.accountName, 'New Person');
  assert.equal(toPublic(edited).label, 'Airtel Money');
  assert.equal(methodDetailFor(edited), 'Airtel Money');
  assert.equal(methodDetailFor(validateAccount({ type: 'bank', bankName: 'Zanaco', accountName: 'MISA', accountNumber: '1' }).value!), 'Zanaco');
});

test('stored list survives bad JSON and unknown types', () => {
  assert.deepEqual(parseAccounts('not json'), []);
  assert.deepEqual(parseAccounts('{"a":1}'), []);
  assert.equal(parseAccounts(JSON.stringify([{ id: 'x', type: 'bank' }, { id: 'y', type: 'fax' }])).length, 1);
});

test('logos: PNG/JPEG/WebP only, bytes must match, size limited, no SVG', () => {
  assert.equal(parseLogo(dataUrl('image/png', PNG)).mime, 'image/png');
  assert.ok(parseLogo(dataUrl('image/svg+xml', Buffer.from('<svg/>'))).error);
  assert.ok(parseLogo(dataUrl('image/png', Buffer.from('GIF89a'))).error);
  assert.ok(parseLogo(dataUrl('image/png', Buffer.concat([PNG, Buffer.alloc(MAX_LOGO_BYTES)]))).error);
  assert.ok(parseLogo(42).error);
});

test('reorder needs every id exactly once', () => {
  const a = validateAccount({ type: 'mtn_momo', accountName: 'A', accountNumber: '0961234567' }).value!;
  const b = validateAccount({ type: 'airtel_money', accountName: 'B', accountNumber: '0971234567' }).value!;
  assert.deepEqual(reorder([a, b], [b.id, a.id])!.map((x) => x.id), [b.id, a.id]);
  assert.equal(reorder([a, b], [a.id]), null);
  assert.equal(reorder([a, b], [a.id, a.id]), null);
});

test('payment reference: member number, or MISA- code that finance can search', () => {
  assert.equal(paymentReferenceFor({ id: 'x', memberNumber: 'MZ-2026-0001' }), 'MZ-2026-0001');
  const ref = paymentReferenceFor({ id: '3f9a2c1b-0000-4000-8000-000000000000', memberNumber: null });
  assert.equal(ref, 'MISA-3F9A2C1B');
  assert.equal(idPrefixFromReference(ref), '3f9a2c1b');
  assert.equal(idPrefixFromReference('John'), null);
});

test('membership state: new, active, renewal due, expired', () => {
  assert.equal(membershipStateFrom({ endDate: null, open: true, expired: false }), 'new');
  assert.equal(membershipStateFrom({ endDate: new Date(), open: false, expired: false }), 'active');
  assert.equal(membershipStateFrom({ endDate: new Date(), open: true, expired: false }), 'renewal_due');
  assert.equal(membershipStateFrom({ endDate: new Date(), open: true, expired: true }), 'expired');
});

test('payment state is separate: pending wins, then the newest decision', () => {
  const now = new Date('2026-12-11T10:00:00Z');
  const d = (days: number) => new Date(now.getTime() - days * 86400000);
  assert.deepEqual(paymentStateFrom([], now), { state: 'not_submitted', paymentId: null });
  assert.equal(paymentStateFrom([{ id: 'r', status: 'rejected', createdAt: d(3), rejectedAt: d(2) }, { id: 'p', status: 'reported', createdAt: d(1) }], now).state, 'pending');
  assert.deepEqual(paymentStateFrom([{ id: 'c', status: 'completed', createdAt: d(40), confirmedAt: d(40) }, { id: 'r', status: 'rejected', createdAt: d(3), rejectedAt: d(2) }], now), { state: 'rejected', paymentId: 'r' });
  // rejected, then a later confirmed one: verified
  assert.equal(paymentStateFrom([{ id: 'r', status: 'rejected', createdAt: d(5), rejectedAt: d(4) }, { id: 'c', status: 'completed', createdAt: d(3), confirmedAt: d(1) }], now).state, 'approved');
  assert.equal(paymentStateFrom([{ id: 'c', status: 'completed', createdAt: d(VERIFIED_NOTICE_DAYS + 2), confirmedAt: d(VERIFIED_NOTICE_DAYS + 1) }], now).state, 'not_submitted');
  assert.equal(paymentStateFrom([{ id: 'x', status: 'cancelled', createdAt: d(1) }, { id: 'o', status: 'pending', createdAt: d(1) }], now).state, 'not_submitted');
});

test('a different amount needs a reason', () => {
  assert.equal(amountNeedsReason(200, 200), false);
  assert.equal(amountNeedsReason(200.001, 200), false);
  assert.equal(amountNeedsReason(250, 200), true);
  assert.equal(amountNeedsReason(250, null), false);
});
