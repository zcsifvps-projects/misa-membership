import test from 'node:test';
import assert from 'node:assert/strict';
import { paymentReportedEmail, paymentConfirmedEmail, paymentNotFoundEmail, financePaymentReportedEmail } from '../src/emailTemplates';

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
