import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentReportedEmail, paymentConfirmedEmail, paymentNotFoundEmail, financePaymentReportedEmail, applicationApprovedEmail, applicationRejectedEmail, membershipExpiredEmail, paymentReceiptEmail } from '../src/emailTemplates';

const evil = '<script>alert(1)</script>"><img src=x onerror=alert(1)>';

test('payment emails escape everything a person typed', () => {
  const mails = [
    paymentReportedEmail(evil, 500, evil),
    paymentConfirmedEmail(evil, 500, evil, { renewal: false, held: false, memberNumber: evil }),
    paymentNotFoundEmail(evil, evil, evil),
    financePaymentReportedEmail(evil, evil, 500, evil, 2),
  ];
  for (const m of mails) {
    assert.ok(!m.html.includes('<script>'), 'script tag must be escaped');
    assert.ok(!m.html.includes('<img src=x'), 'injected tags must be escaped');
    assert.ok(m.html.includes('&lt;script&gt;'));
  }
});

test('payment emails say the right thing', () => {
  assert.match(paymentReportedEmail('Ana', 500, 'FT1').html, /ZMW 500\.00/);
  assert.match(paymentConfirmedEmail('Ana', 500, 'RCT-2026-0001', { renewal: true, held: false }).html, /renewed/);
  assert.match(paymentConfirmedEmail('Ana', 500, 'RCT-2026-0001', { renewal: false, held: true }).html, /as soon as your application has been approved/);
  assert.match(paymentConfirmedEmail('Ana', 500, 'RCT-2026-0001', { renewal: false, held: false }).html, /now <strong>active/);
  assert.match(paymentNotFoundEmail('Ana', 'FT1', 'No deposit found').html, /No deposit found/);
  assert.match(financePaymentReportedEmail('Fin', 'Ana', 500, 'FT1', 1).html, /1 payment is waiting/);
  assert.match(financePaymentReportedEmail('Fin', 'Ana', 500, 'FT1', 3).html, /3 payments are waiting/);
});

test('approval email: pay-next wording, or active wording with the member ID when a payment was already confirmed', () => {
  const pay = applicationApprovedEmail('Ruth Phiri');
  assert.match(pay.subject, /approved/);
  assert.match(pay.html, /how to pay/);
  const active = applicationApprovedEmail('Ruth Phiri', { active: true, memberNumber: 'MZ-2026-0007' });
  assert.match(active.subject, /active/);
  assert.match(active.html, /MZ-2026-0007/);
  assert.match(applicationApprovedEmail('X', { newAccount: true }).html, /set your password/);
});

test('rejection email escapes the reason; expired email names the end date', () => {
  const r = applicationRejectedEmail('A <b>', 'Not <script>eligible</script>');
  assert.ok(!r.html.includes('<script>'));
  const e = membershipExpiredEmail('Ruth', new Date('2026-12-10T00:00:00Z'), 'https://misamembership.online/dashboard');
  assert.match(e.subject, /expired/);
  assert.match(e.html, /10 December 2026/);
});

test('receipt email formats money and escapes values', () => {
  const m = paymentReceiptEmail('Ruth', '<gold>', 1500, 'MZ-2026-0001');
  assert.match(m.html, /ZMW 1,500\.00/);
  assert.ok(!m.html.includes('<gold>'));
});
