// Branded MISA Zambia email templates. Each returns { subject, html }.

// Read when each email is built (not at import time, which runs before server.ts loads backend/.env).
const appUrl = (): string => (process.env.APP_BASE_URL || 'https://misamembership.online').replace(/\/+$/, '');

const shell = (heading: string, bodyHtml: string, cta?: { label: string; url: string }): string => `
<div style="margin:0;padding:0;background:#f3f4f6;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:560px;margin:0 auto;padding:24px;">
    <div style="background:linear-gradient(90deg,#1e3a8a,#3b82f6);height:6px;border-radius:8px 8px 0 0;"></div>
    <div style="background:#ffffff;padding:32px;border:1px solid #e5e7eb;border-top:none;border-radius:0 0 8px 8px;">
      <h1 style="margin:0 0 8px;font-size:20px;color:#1e3a8a;">MISA Zambia</h1>
      <p style="margin:0 0 24px;font-size:12px;color:#9ca3af;letter-spacing:1px;text-transform:uppercase;">Membership Platform</p>
      <h2 style="margin:0 0 16px;font-size:18px;color:#111827;">${esc(heading)}</h2>
      <div style="font-size:14px;color:#374151;line-height:1.6;">${bodyHtml}</div>
      ${cta ? `<div style="margin:28px 0 8px;"><a href="${esc(cta.url)}" style="display:inline-block;background:#1e3a8a;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:6px;font-size:14px;font-weight:bold;">${cta.label}</a></div>` : ''}
      <hr style="border:none;border-top:1px solid #e5e7eb;margin:28px 0 16px;">
      <p style="margin:0;font-size:12px;color:#9ca3af;">Media Institute of Southern Africa (MISA) Zambia Chapter. This is an automated message — please do not reply directly. You are receiving it because you have an account on the MISA Zambia Membership Platform. <a href="${appUrl()}/privacy/" style="color:#9ca3af;">Privacy Policy</a></p>
    </div>
  </div>
</div>`;

// Everything a person typed (names, reasons, messages) is escaped before it goes into email HTML.
const esc = (v: unknown): string =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const zmwText = (n: number) => `ZMW ${Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const welcomeEmail = (name: string) => ({
  subject: 'Welcome to MISA Zambia',
  html: shell(
    `Welcome, ${name}`,
    `<p>Thank you for applying to join MISA Zambia. We have received your membership application.</p>
     <p>Our team will review it and you will see the outcome on your dashboard. If we need anything more from you, we will ask there.</p>`,
    { label: 'Go to your dashboard', url: `${appUrl()}/dashboard` }
  ),
});

// Sent when an administrator approves an application. `active` = a registration payment was already confirmed,
// so approval started the membership straight away.
export const applicationApprovedEmail = (name: string, opts: { active?: boolean; memberNumber?: string | null; newAccount?: boolean } = {}) => ({
  subject: opts.active
    ? 'Your MISA Zambia application is approved and your membership is active'
    : 'Your MISA Zambia application has been approved',
  html: shell(
    `Good news, ${name}`,
    opts.active
      ? `<p>Your membership application has been <strong>approved</strong>. Your payment was already confirmed, so your membership is now <strong>active</strong>.</p>
         ${opts.memberNumber ? `<p>Your Member ID is <strong>${esc(opts.memberNumber)}</strong>.</p>` : ''}
         <p>You can download your official membership certificate from your dashboard.</p>`
      : `<p>Your membership application has been <strong>approved</strong>.</p>
         <p>Please sign in to see your membership fee and how to pay it. Your certificate and Member ID are issued as soon as your payment is confirmed.</p>
         ${opts.newAccount ? '<p>A separate email contains a link to set your password.</p>' : ''}`,
    opts.active
      ? { label: 'View my certificate', url: `${appUrl()}/dashboard` }
      : { label: 'See how to pay', url: `${appUrl()}/dashboard?tab=subscription` }
  ),
});

export const applicationRejectedEmail = (name: string, reason?: string) => ({
  subject: 'Update on your MISA Zambia application',
  html: shell(
    `Application update`,
    `<p>Dear ${esc(name)},</p>
     <p>After review, your membership application was not approved at this time.</p>
     ${reason ? `<p style="background:#fef2f2;border-left:3px solid #dc2626;padding:10px 14px;color:#991b1b;">${esc(reason)}</p>` : ''}
     <p>If you believe this was in error or would like to reapply, please contact the MISA Secretariat.</p>`
  ),
});

export const infoRequestedEmail = (name: string, message?: string) => ({
  subject: 'More information needed for your MISA Zambia application',
  html: shell(
    `We need a little more information`,
    `<p>Dear ${esc(name)},</p>
     <p>Our team has reviewed your application and needs some additional information before proceeding:</p>
     ${message ? `<p style="background:#fffbeb;border-left:3px solid #d97706;padding:10px 14px;color:#92400e;">${esc(message)}</p>` : ''}
     <p>Please log in and update your application.</p>`,
    { label: 'Update my application', url: `${appUrl()}/dashboard` }
  ),
});

export const paymentReceiptEmail = (name: string, tier: string, amount: number, memberNumber?: string) => ({
  subject: 'Payment received — your MISA Zambia membership is active',
  html: shell(
    `Payment confirmed`,
    `<p>Dear ${esc(name)},</p>
     <p>We have received your membership payment. Your membership is now <strong>active</strong>.</p>
     <table style="width:100%;font-size:14px;margin:16px 0;border-collapse:collapse;">
       <tr><td style="padding:6px 0;color:#6b7280;">Membership tier</td><td style="padding:6px 0;text-align:right;font-weight:bold;text-transform:capitalize;">${esc(tier)}</td></tr>
       <tr><td style="padding:6px 0;color:#6b7280;">Amount paid</td><td style="padding:6px 0;text-align:right;font-weight:bold;">${esc(zmwText(amount))}</td></tr>
       ${memberNumber ? `<tr><td style="padding:6px 0;color:#6b7280;">Member ID</td><td style="padding:6px 0;text-align:right;font-weight:bold;color:#1e3a8a;">${esc(memberNumber)}</td></tr>` : ''}
     </table>
     <p>You can now download your official membership certificate from your dashboard.</p>`,
    { label: 'View my certificate', url: `${appUrl()}/dashboard` }
  ),
});

// ── Manual (direct) payments ──

export const paymentReportedEmail = (name: string, amount: number, reference: string) => ({
  subject: 'We received your payment report — MISA Zambia',
  html: shell(
    'Payment report received',
    `<p>Dear ${esc(name)},</p>
     <p>Thank you. We have received your report of a payment of <strong>${esc(zmwText(amount))}</strong> (reference <strong>${esc(reference)}</strong>) together with your proof of payment.</p>
     <p>Our finance team will check it against MISA's records and confirm it. You will get another email as soon as it is confirmed, and you can follow its status on your Subscription page.</p>`,
    { label: 'View my payments', url: `${appUrl()}/dashboard?tab=subscription` }
  ),
});

export const paymentConfirmedEmail = (name: string, amount: number, receiptNumber: string, opts: { renewal: boolean; held: boolean; memberNumber?: string | null; footer?: string }) => ({
  subject: opts.held ? `Payment confirmed (${receiptNumber}) — MISA Zambia` : opts.renewal ? `Renewal confirmed (${receiptNumber}) — MISA Zambia` : `Payment confirmed (${receiptNumber}) — your MISA Zambia membership is active`,
  html: shell(
    'Payment confirmed',
    `<p>Dear ${esc(name)},</p>
     <p>We have confirmed your payment of <strong>${esc(zmwText(amount))}</strong>.</p>
     <table style="width:100%;font-size:14px;margin:16px 0;border-collapse:collapse;">
       <tr><td style="padding:6px 0;color:#6b7280;">Receipt number</td><td style="padding:6px 0;text-align:right;font-weight:bold;">${esc(receiptNumber)}</td></tr>
       ${opts.memberNumber ? `<tr><td style="padding:6px 0;color:#6b7280;">Member ID</td><td style="padding:6px 0;text-align:right;font-weight:bold;color:#1e3a8a;">${esc(opts.memberNumber)}</td></tr>` : ''}
     </table>
     ${opts.held
       ? '<p>Your membership will start as soon as your application has been approved. We will email you when that happens.</p>'
       : opts.renewal
         ? '<p>Your membership has been <strong>renewed</strong>. Your updated certificate is available on your dashboard.</p>'
         : '<p>Your membership is now <strong>active</strong>. You can download your official membership certificate from your dashboard.</p>'}
     ${opts.footer ? `<p style="margin-top:20px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:13px;color:#4b5563;white-space:pre-line;">${esc(opts.footer)}</p>` : ''}`,
    { label: 'View my certificate', url: `${appUrl()}/dashboard` }
  ),
});

export const paymentNotFoundEmail = (name: string, reference: string, note: string) => ({
  subject: 'We could not find your payment — MISA Zambia',
  html: shell(
    'We could not find your payment',
    `<p>Dear ${esc(name)},</p>
     <p>Our finance team could not match your payment (reference <strong>${esc(reference)}</strong>) with MISA's records.</p>
     <p style="background:#fffbeb;border-left:3px solid #d97706;padding:10px 14px;color:#92400e;">${esc(note)}</p>
     <p>Please check the details and, if you have paid, report the payment again with a clear proof of payment (it must show the amount, the date and the reference number).</p>`,
    { label: 'Report my payment again', url: `${appUrl()}/dashboard?tab=subscription` }
  ),
});

export const financePaymentReportedEmail = (financeName: string, memberName: string, amount: number, reference: string, waiting: number) => ({
  subject: `Payment reported: ${zmwText(amount)} from ${memberName}`,
  html: shell(
    'A member reported a payment',
    `<p>Hello ${esc(financeName)},</p>
     <p><strong>${esc(memberName)}</strong> reports a payment of <strong>${esc(zmwText(amount))}</strong> (reference <strong>${esc(reference)}</strong>) and has uploaded proof of payment.</p>
     <p>${waiting === 1 ? '1 payment is' : `${waiting} payments are`} waiting for confirmation.</p>`,
    { label: 'Open Payments', url: `${appUrl()}/dashboard?tab=payments` }
  ),
});

export const passwordResetEmail = (name: string, resetUrl: string) => ({
  subject: 'Reset your MISA Zambia password',
  html: shell(
    `Password reset request`,
    `<p>Dear ${esc(name)},</p>
     <p>We received a request to reset your password. Click the button below to set a new one. This link expires in 1 hour.</p>
     <p style="font-size:13px;color:#6b7280;">If you didn't request this, you can safely ignore this email.</p>`,
    { label: 'Reset my password', url: resetUrl }
  ),
});

export const memberInviteEmail = (name: string, setupUrl: string) => ({
  subject: 'Your MISA Zambia membership account',
  html: shell(
    `Welcome to MISA Zambia, ${name}`,
    `<p>An account has been created for you on the MISA Zambia Membership Platform by the Secretariat.</p>
     <p>Please set your password using the button below to access your membership details and certificate. This link expires in 24 hours.</p>`,
    { label: 'Set my password', url: setupUrl }
  ),
});

export const announcementEmail = (name: string, title: string, content: string) => ({
  subject: `MISA Zambia: ${title}`,
  html: shell(
    title,
    `<p>Dear ${esc(name)},</p>
     <div style="margin:12px 0;padding:12px 16px;background:#f9fafb;border-left:3px solid #1e3a8a;border-radius:4px;">${esc(content).replace(/\n/g, '<br>')}</div>
     <p style="font-size:13px;color:#6b7280;">You are receiving this because you are a MISA Zambia member.</p>`,
    { label: 'Open your dashboard', url: `${appUrl()}/dashboard` }
  ),
});

export const applicationUnderReviewEmail = (name: string) => ({
  subject: 'Your MISA Zambia application is under review',
  html: shell(
    'Your application is being reviewed',
    `<p>Dear ${esc(name)},</p>
     <p>Your membership application has been received and is now <strong>under review</strong> by the MISA Zambia Secretariat.</p>
     <p>We'll let you know as soon as a decision is made. You can check your status anytime on your dashboard.</p>`,
    { label: 'View my application', url: `${appUrl()}/dashboard` }
  ),
});

export const draftReminderEmail = (name: string, continueUrl: string) => ({
  subject: 'Finish your MISA Zambia membership application',
  html: shell(
    `Hello ${name}, your application is waiting`,
    `<p>You created an account on the MISA Zambia Membership Platform but have not yet submitted your membership application.</p>
     <p>Sign in to pick up where you left off. It only takes a few minutes, and anything you already entered is saved.</p>`,
    { label: 'Continue my application', url: continueUrl }
  ),
});

export const renewalReminderEmail = (name: string, daysLeft: number, endDate: Date, renewUrl: string) => ({
  subject: daysLeft <= 7
    ? `Your MISA Zambia membership expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`
    : 'Your MISA Zambia membership is due for renewal soon',
  html: shell(
    `Hello ${name}, time to renew`,
    `<p>Your MISA Zambia membership expires on <strong>${endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong> (${daysLeft} day${daysLeft === 1 ? '' : 's'} from now).</p>
     <p>Pay your renewal fee and report it from your dashboard (with your proof of payment) to stay a member without a break. If you pay before your membership ends, the new year is added to the end of your current one. Your certificate and member number stay the same.</p>`,
    { label: 'Renew my membership', url: renewUrl }
  ),
});

// To an administrator who kept "new applications" on in My account > E-mail notifications.
export const adminApplicationSubmittedEmail = (adminFirstName: string, applicantName: string, resubmitted: boolean, waiting: number) => ({
  subject: resubmitted ? `Application resubmitted: ${applicantName}` : `New membership application: ${applicantName}`,
  html: shell(
    resubmitted ? 'An application was resubmitted' : 'New membership application',
    `<p>Dear ${esc(adminFirstName)},</p>
     <p><strong>${esc(applicantName)}</strong> has ${resubmitted ? 'sent the information you asked for and resubmitted' : 'submitted'} a membership application.</p>
     <p>${waiting} application${waiting === 1 ? ' is' : 's are'} now waiting for review.</p>
     <p style="font-size:12px;color:#6b7280;">You can turn these e-mails off in My account &gt; E-mail notifications.</p>`,
    { label: 'Open the review queue', url: `${appUrl()}/dashboard?tab=approvals` }
  ),
});

// Sent once, on the day a membership lapses without a renewal.
export const membershipExpiredEmail = (name: string, endDate: Date, renewUrl: string) => ({
  subject: 'Your MISA Zambia membership has expired',
  html: shell(
    `Hello ${name}, your membership has expired`,
    `<p>Your MISA Zambia membership ended on <strong>${endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>.</p>
     <p>Your certificate is no longer valid until you renew. Pay your renewal fee and report it from your dashboard (with your proof of payment) to become an active member again. Your member number stays the same.</p>`,
    { label: 'Renew my membership', url: renewUrl }
  ),
});

export const accountDeletedEmail = (name: string) => ({
  subject: 'Your MISA Zambia account has been deleted',
  html: shell(
    `Goodbye ${name}`,
    `<p>As you asked, your personal details and uploaded documents were deleted from the MISA Zambia Membership Platform and your account can no longer be used to sign in.</p>
     <p>Payment and subscription records are kept without your personal details, because MISA must keep financial records. If you did not ask for this, contact MISA Zambia straight away.</p>`
  ),
});

