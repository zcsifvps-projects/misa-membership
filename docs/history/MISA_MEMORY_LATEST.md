# MISA Zambia Membership Platform: Latest Memory

React/Vite/TypeScript frontend, Node/Express/Prisma/MySQL backend, live at misamembership.online. Post-handover maintenance and feature work.

## Setup and conventions
- Two MISA admins: Micheal Njobvu (par@misazambia.org.uk), Clare Tembo (pacb@misazambia.org.uk).
- No git on the server. Backups and deploys are manual file copies. Latest backup: ~/pre-wizard-backup-20260902/ (src, server-src, DB dump).
- Backend change: `npm run build` then `pm2 restart misa-server` (restart required). Frontend change: `npm run build` only.
- PM2 process `misa-server` on port 3002. Logs: `pm2 logs misa-server` or `/root/.pm2/logs/misa-server-*.log`.
- User runs all commands over SSH and pastes output back. No direct server access from chat.
- Database has mixed collations (utf8mb4_unicode_ci vs utf8mb4_0900_ai_ci). Avoid `SET @var` in SQL, use hardcoded strings.

## Completed
- Removed the `institution` vs `institutional` tier typo from code and database (20 legacy rows fixed).
- Registration duplicate-email now gives a clear error.
- Admin Payments view built. PrimePay narration includes the member's name.
- Email moved from Gmail to Brevo. Domain authenticated (DKIM, DMARC). Sender: noreply@misamembership.online.
- "Failed to add member" was always P2002 duplicate email. Real errors are now logged and a clear "already exists" message is shown.
- Add Member sends no email itself. Any welcome email came from the person's earlier self-registration.
- 3-step registration wizard live (src/pages/RegistrationWizard.tsx): account basics, category-specific KYC with province/district (saved to localStorage), documents + consent + submit. Draft and requires_info users are redirected to /register on login and resume. Old Register.tsx kept as rollback (it still contains a REGISTRATION_PAUSED flag).
- Set-password flow for admin-added members: null password returns 403 PASSWORD_NOT_SET, a reset email is sent automatically, member sets password via /reset-password?token=... Route: POST /api/auth/set-password. Invite email (24hr link) is sent automatically when an admin adds a member.
- Email overhaul: welcome email now fires on wizard Step 3 submit. Templates: welcome, memberInvite, passwordReset, applicationApproved, applicationRejected, infoRequested, applicationUnderReview, paymentReceipt, announcement.
- Snapshot Sep 2 2026: 241 users (2 admins, 239 members); 147 approved, 85 draft, 7 under review, 1 submitted, 1 requires_info.

## Open
1. Certificate PDF on mobile is cut off or split. Cause: CSS forces 297mm x 210mm (A4 landscape) but the mobile print dialog defaults to Letter. Fix: add `@page { size: 297mm 210mm landscape; margin: 0; }` inside the `@media print` block in src/components/MembershipCertificate.tsx (around lines 146-153). Waiting on `sed -n '140,155p'` output of that file.
2. Test Harris saw "account created by MISA, check your email" on first login after approval. Database shows the password IS saved (password_is_null = 0), so the wizard is not at fault. Likely reached via a reset path or wrong password. Confirm how they got there, and consider changing the wording for self-registered users.
3. Emails to par@misazambia.org.uk do not reach the inbox. Brevo shows Delivered and Opened in the same minute, which points to a security scanner or quarantine. Their IT must check quarantine.
4. Reset-email polish: debounce the resend button, and show a clearer message when an older link is used (only the newest reset link works).
5. 85 draft members will resume at wizard Step 2 on next login. A bulk invite email may help.
6. Non-urgent: frontend bundle 866KB, mixed collations, no git.

## Reference
- Zambia provinces/districts (10/116): src/constants/zambia.ts, single source of truth.
- Tiers (bronze, silver, gold, student, institutional, associate) are DB-driven via the membershipconfig table. See getTierFeeFromDb.
- A reusable PrimePay integration guide exists (mobile money + card, callback verification). Ask the user if they still have it.
- Brevo SMTP credentials live in server/.env.
