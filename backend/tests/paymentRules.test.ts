import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalisePaymentMode, modeRules, feeDue, assessAmount, addOneYear, renewalEndDate, registrationDates,
  referenceKey, formatReceiptNumber, nextReceiptNumber, roleMayDo, toMinor,
} from '../src/paymentRules';
import { screenIndividualApplicant, containsWholeTerm } from '../src/eligibility';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);

test('payment mode: unknown or missing falls back to manual', () => {
  assert.equal(normalisePaymentMode(undefined), 'manual');
  assert.equal(normalisePaymentMode(''), 'manual');
  assert.equal(normalisePaymentMode('crypto'), 'manual');
  assert.equal(normalisePaymentMode(' ONLINE '), 'online');
  assert.equal(normalisePaymentMode('both'), 'both');
});

test('mode matrix: what each mode allows', () => {
  assert.deepEqual(modeRules('manual'), { primePayAllowed: false, memberReportAllowed: true, financeRecordAllowed: true, financeReviewAllowed: true });
  assert.deepEqual(modeRules('online'), { primePayAllowed: true, memberReportAllowed: false, financeRecordAllowed: true, financeReviewAllowed: true });
  assert.deepEqual(modeRules('both'), { primePayAllowed: true, memberReportAllowed: true, financeRecordAllowed: true, financeReviewAllowed: true });
});

test('fee due: configured price, half for associates, bad input refused', () => {
  assert.equal(feeDue(500, false), 500);
  assert.equal(feeDue(500, true), 250);
  assert.equal(feeDue(200, true), 100);
  assert.equal(feeDue(2000, true), 1000);
  assert.equal(feeDue(0, false), null);
  assert.equal(feeDue(-5, false), null);
  assert.equal(feeDue(NaN, false), null);
});

test('amount sufficiency: below refused, equal accepted, above accepted and flagged', () => {
  assert.deepEqual(assessAmount(499, 500), { verdict: 'insufficient', accepted: false, shortfall: 1, overpaidBy: 0 });
  assert.deepEqual(assessAmount(500, 500), { verdict: 'exact', accepted: true, shortfall: 0, overpaidBy: 0 });
  assert.deepEqual(assessAmount(650, 500), { verdict: 'over', accepted: true, shortfall: 0, overpaidBy: 150 });
  assert.equal(assessAmount(0, 500).accepted, false);
  assert.equal(assessAmount(-10, 500).accepted, false);
  assert.equal(assessAmount(NaN, 500).accepted, false);
});

test('amount maths uses whole ngwee (no floating point surprises)', () => {
  assert.equal(toMinor(0.1 + 0.2), 30);
  assert.equal(assessAmount(0.1 + 0.2, 0.3).verdict, 'exact');
  assert.equal(assessAmount(199.99, 200).verdict, 'insufficient');
});

test('one year later, including 29 February', () => {
  assert.equal(iso(addOneYear(d('2026-03-15'))), '2027-03-15');
  assert.equal(iso(addOneYear(d('2024-02-29'))), '2025-02-28');
  assert.equal(iso(addOneYear(d('2023-12-31'))), '2024-12-31');
});

test('renewal end date: early, on time, expired, back-filled', () => {
  // early: 100 days left, keeps them
  assert.equal(iso(renewalEndDate(d('2026-12-31'), d('2026-09-22'))), '2027-12-31');
  // on the expiry day
  assert.equal(iso(renewalEndDate(d('2026-12-31'), d('2026-12-31'))), '2027-12-31');
  // expired two months ago: starts from the payment date
  assert.equal(iso(renewalEndDate(d('2026-10-09'), d('2026-12-09'))), '2027-12-09');
  // no current subscription
  assert.equal(iso(renewalEndDate(null, d('2026-12-09'))), '2027-12-09');
  // back-filled payment received in the past, membership still running beyond it
  assert.equal(iso(renewalEndDate(d('2027-03-01'), d('2026-11-20'))), '2028-03-01');
});

test('registration starts on the date the money was received', () => {
  const r = registrationDates(d('2026-11-20'));
  assert.equal(iso(r.start), '2026-11-20');
  assert.equal(iso(r.end), '2027-11-20');
});

test('reference key: case, spacing and padding never make a duplicate look new', () => {
  assert.equal(referenceKey('  ft 2412   9981 '), 'FT 2412 9981');
  assert.equal(referenceKey('ft 2412 9981'), referenceKey('FT 2412 9981'));
  assert.equal(referenceKey('MZ-2026-0007'), 'MZ-2026-0007');
  assert.equal(referenceKey(''), null);
  assert.equal(referenceKey('  '), null);
  assert.equal(referenceKey('ab'), null);
  assert.equal(referenceKey('x'.repeat(121)), null);
  assert.equal(referenceKey(undefined), null);
});

test('receipt numbers: RCT-YYYY-NNNN, sequential per year', () => {
  assert.equal(formatReceiptNumber(2026, 1), 'RCT-2026-0001');
  assert.equal(formatReceiptNumber(2026, 12345), 'RCT-2026-12345');
  assert.equal(nextReceiptNumber(2026, []), 'RCT-2026-0001');
  assert.equal(nextReceiptNumber(2026, ['RCT-2026-0001', 'RCT-2026-0009', null, 'junk']), 'RCT-2026-0010');
  assert.equal(nextReceiptNumber(2027, ['RCT-2026-0009']), 'RCT-2027-0001');
});

test('who may do what: finance records and confirms, admin reads and cancels, nobody else', () => {
  for (const a of ['record', 'confirm', 'reject'] as const) {
    assert.equal(roleMayDo('finance', a), true, `finance ${a}`);
    assert.equal(roleMayDo('admin', a), false, `admin must NOT ${a}`);
    assert.equal(roleMayDo('member', a), false);
    assert.equal(roleMayDo('guest', a), false);
    assert.equal(roleMayDo(undefined, a), false);
  }
  for (const a of ['cancel', 'changeMode', 'editInstructions', 'createFinanceAccount'] as const) {
    assert.equal(roleMayDo('admin', a), true, `admin ${a}`);
    assert.equal(roleMayDo('finance', a), false, `finance must NOT ${a}`);
    assert.equal(roleMayDo('member', a), false);
  }
  assert.equal(roleMayDo('admin', 'readAll'), true);
  assert.equal(roleMayDo('finance', 'readAll'), true);
  assert.equal(roleMayDo('member', 'readAll'), false);
});

test('eligibility: the "mp" bug is gone (whole words only)', () => {
  for (const title of ['Computer Technician', 'Campaign Manager', 'Employment Officer', 'Simple Editor', 'Sports Reporter', 'Administrator']) {
    assert.deepEqual(screenIndividualApplicant(title, 'Daily Mail'), [], title);
  }
});

test('eligibility: real restricted roles are still blocked', () => {
  assert.equal(screenIndividualApplicant('MP', '')[0]?.code, 'RESTRICTED_OCCUPATION');
  assert.equal(screenIndividualApplicant('Member of Parliament', '')[0]?.code, 'RESTRICTED_OCCUPATION');
  assert.equal(screenIndividualApplicant('Former Senator', '')[0]?.code, 'RESTRICTED_OCCUPATION');
  assert.equal(screenIndividualApplicant('Deputy Minister', '')[0]?.code, 'RESTRICTED_OCCUPATION');
  assert.equal(screenIndividualApplicant('Police Officer', '')[0]?.code, 'RESTRICTED_OCCUPATION');
  assert.equal(screenIndividualApplicant('Government  Official', '')[0]?.code, 'RESTRICTED_OCCUPATION');
  assert.equal(screenIndividualApplicant('Journalist', 'Zambia Police Service')[0]?.code, 'GOVERNMENT_EMPLOYEE');
  assert.equal(screenIndividualApplicant('Journalist', 'Ministry of Defence, Military')[0]?.code, 'GOVERNMENT_EMPLOYEE');
  assert.equal(screenIndividualApplicant('Journalist', 'Secret Service')[0]?.code, 'GOVERNMENT_EMPLOYEE');
});

test('eligibility: words that merely contain a restricted word are allowed', () => {
  assert.deepEqual(screenIndividualApplicant('Policy Analyst', 'Policy Research Institute'), []);
  assert.deepEqual(screenIndividualApplicant('Administrator', 'Ministerial Press'), []);
  assert.equal(containsWholeTerm('MPs and aides', 'mp'), true);
  assert.equal(containsWholeTerm('Company', 'mp'), false);
});

test('member number: next after the HIGHEST issued, so a deleted account never causes a duplicate', async () => {
  const { nextMemberNumber } = await import('../src/paymentRules');
  assert.equal(nextMemberNumber(2026, []), 'MZ-2026-0001');
  assert.equal(nextMemberNumber(2026, ['MZ-2026-0001', 'MZ-2026-0003']), 'MZ-2026-0004'); // 0002 was deleted
  assert.equal(nextMemberNumber(2026, ['MZ-2025-0099', null, 'junk']), 'MZ-2026-0001');
  assert.equal(nextMemberNumber(2026, ['MZ-2026-9999']), 'MZ-2026-10000');
});

test('renewal window: opens 30 days before the end date, stays open after it, no window for a first registration', async () => {
  const { renewalWindow } = await import('../src/paymentRules');
  const end = new Date('2027-12-10T00:00:00Z');
  const far = renewalWindow(end, new Date('2027-06-01T00:00:00Z'));
  assert.equal(far.open, false);
  assert.equal(far.opensAt!.toISOString(), '2027-11-10T00:00:00.000Z');
  assert.equal(renewalWindow(end, new Date('2027-11-10T00:00:00Z')).open, true); // first day of the window
  assert.equal(renewalWindow(end, new Date('2027-11-09T23:59:59Z')).open, false);
  const after = renewalWindow(end, new Date('2027-12-11T00:00:00Z'));
  assert.equal(after.open, true); assert.equal(after.expired, true); assert.equal(after.daysLeft, 0);
  assert.equal(renewalWindow(null).open, true);
});
