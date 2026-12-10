import test from 'node:test';
import assert from 'node:assert/strict';
import { ORG_DEFAULTS, readOrgSettings, validateOrgSettings, reminderStages, twoFactorRequiredFor, readNotifySettings } from '../src/orgSettings';

test('defaults match what the platform did before: 30-day window, 7-day reminder, expired notice, 12 h', () => {
  assert.equal(ORG_DEFAULTS.renewalWindowDays, 30);
  assert.deepEqual(reminderStages(ORG_DEFAULTS), [{ stage: 2, days: 7 }]);
  assert.equal(ORG_DEFAULTS.sendExpiredNotice, true);
  assert.equal(ORG_DEFAULTS.staffSessionHours, 12);
});

test('a damaged stored value falls back to the defaults instead of breaking', () => {
  assert.deepEqual(readOrgSettings('not json'), ORG_DEFAULTS);
  assert.deepEqual(readOrgSettings(JSON.stringify({ renewalWindowDays: 500 })), ORG_DEFAULTS);
  assert.equal(readOrgSettings(JSON.stringify({ renewalWindowDays: 45 })).renewalWindowDays, 45);
});

test('validation: ranges, whole numbers, reminder order, footer length; nothing changes when invalid', () => {
  const ok = validateOrgSettings({ renewalWindowDays: '60', firstReminderDays: 30, secondReminderDays: 7, financialYearStartMonth: 7 }, ORG_DEFAULTS);
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.value.renewalWindowDays, 60);
  assert.deepEqual(reminderStages(ok.value), [{ stage: 2, days: 7 }, { stage: 1, days: 30 }]);
  const bad = validateOrgSettings({ renewalWindowDays: 3, firstReminderDays: 5, financialYearStartMonth: 13, receiptFooter: 'x'.repeat(501) }, ORG_DEFAULTS);
  assert.equal(bad.errors.length, 4);
  assert.deepEqual(bad.value, ORG_DEFAULTS);
  assert.equal(validateOrgSettings({ firstReminderDays: 10, secondReminderDays: 14 }, ORG_DEFAULTS).errors.length, 1);
  assert.equal(validateOrgSettings({ secondReminderDays: 0 }, ORG_DEFAULTS).value.secondReminderDays, 0); // 0 = off
  assert.equal(validateOrgSettings({ staffSessionHours: 1.5 }, ORG_DEFAULTS).errors.length, 1);
});

test('two-step requirement is per role and never applies to members', () => {
  const s = { ...ORG_DEFAULTS, require2faFinance: true };
  assert.equal(twoFactorRequiredFor(s, 'finance'), true);
  assert.equal(twoFactorRequiredFor(s, 'admin'), false);
  assert.equal(twoFactorRequiredFor({ ...s, require2faAdmin: true }, 'member'), false);
});

test('notification choices default to on', () => {
  assert.deepEqual(readNotifySettings(undefined), { paymentReported: true, applicationSubmitted: true });
  assert.equal(readNotifySettings(JSON.stringify({ paymentReported: false })).paymentReported, false);
});
