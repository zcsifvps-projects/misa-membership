# MISA Zambia Membership Platform — Handoff for New Session

**Live system:** misamembership.online
**Stack:** React/Vite/TypeScript frontend + Node/Express/Prisma/MySQL backend
**Server access:** the user runs all commands themselves via SSH and pastes output back — Claude does not have direct server access in this environment. Always give copy-pasteable bash/SQL commands, wait for pasted output, then act on it.
**Two admins:** Micheal Njovu, Clare Tembo

## Working conventions established this project
- **This is a LIVE production system with real members and real payments.** Always take a `mysqldump` backup before any schema change or bulk data operation. Never run destructive SQL without explicit confirmation.
- User pastes terminal output back after each command — build the next command based on what's actually returned, don't assume a fix worked without seeing confirmation.
- Prefer minimal, surgical edits (python3 heredocs with exact-string `assert count==1` patterns) over rewriting whole files, to avoid unintended regressions on live code.
- After any backend (`server/`) change: `npm run build` then `pm2 restart misa-server` — restart is required, a build alone does not deploy it.
- After any frontend change: `npm run build` — deploys immediately, no restart needed.
- When a python find-and-replace fails with "anchor found 0x", the usual cause is whitespace/blank-line mismatch — ask for `cat -A` or `sed -n` on the exact lines before retrying blind.

## Recently fixed (this session)
1. **Critical tier-key bug**: `institution` vs `institutional` typo existed in ~8 places across the codebase and database (seed data, tier config, validation logic). Fully eradicated — verify any new tier-related code uses `institutional`, not `institution`.
2. **Registration duplicate-email handling** — now returns a clear error instead of a generic failure.
3. **Admin Payments view** built (member name, amount, method, status, transaction ID). PrimePay mobile-money narration now includes the member's name for traceability on MISA's statement.
4. **Email migrated from Gmail to Brevo** — Gmail was intermittently failing (534/535 auth errors) under load. Domain `misamembership.online` is now authenticated in Brevo (DKIM, DMARC, Brevo-code TXT records added in Hostinger DNS). Sender: `noreply@misamembership.online`. SMTP credentials are in `server/.env` (SMTP_HOST/PORT/USER/PASS/FROM). Confirmed working via a real send with Brevo's delivery tracking (Sent → Delivered → Opened).
5. **"Add New Member" (admin manually adds a member) — SOLVED.** Was throwing a generic "Failed to add member" with zero server-side logging, so it was undiagnosable for days across 3 occurrences (Sheira Kalunga, Rodex Chali, Christine Phiri). Root cause: **P2002 unique-constraint violation — in all 3 cases the person already had an account** (from an earlier self-registration), and the admin didn't know. Fixed in two parts:
   - The route's catch block now logs the real Prisma error + submitted request body via `console.error`, so future failures are diagnosable from `pm2 logs` / `/root/.pm2/logs/misa-server-error.log` without needing to catch it live.
   - The route now detects P2002 specifically (via runtime `'code' in err` check, since `Prisma` is a type-only import in this file — cannot use `instanceof Prisma.PrismaClientKnownRequestError`) and returns a clear 409: "A member with this email already exists. Check the member directory."
   - **Admin guidance going forward**: when this error appears, the person already exists — search the member directory instead of retrying.

## Open items
1. **Email not reaching misazambia.org.uk** (admin Micheal Njovu's own domain address, `par@misazambia.org.uk`) — Brevo's delivery log shows Sent → Delivered → "First opening" all within the same minute of sending, which strongly suggests an automated security/link-scanner on the receiving mail platform is intercepting it before a human sees it (common with Microsoft 365 Safe Links or similar), separate from the visible Spam/Junk folder. **Next step**: ask whoever manages `misazambia.org.uk` email what platform it runs on, and to check for a quarantine/security hold specifically (not just Spam).
2. **Signup redesign — decided, not started.** Problem: most people who self-register never come back to complete KYC, leaving the database full of incomplete accounts. Decision: collapse registration + KYC into a single multi-step wizard, compressed to 3 steps:
   - Step 1: Account basics (name, email, password, category)
   - Step 2: Category-specific details (personal/professional fields, province/district for individual/student; org details for institutional)
   - Step 3: Documents + consent + submit
   Each step should save progress as they go (not just on final submit) so a dropped connection doesn't lose everything — important given users are often on patchy mobile connections in the field. On login before finishing, resume at the last completed step, not a blank form. Dashboard should show only "Application submitted / under review" until MISA approves — no other dashboard features usable. When rejected or needing more info, the existing `requires_info` banner pattern (already built) should point back into the relevant wizard step to fix and resubmit, not a separate flow.
3. **First-login "set password" flow for manually-added members — decided, not built.** Members MISA adds via Add Member have `password = NULL` in the schema (already nullable, no migration needed). Plan: at login, if `password IS NULL`, show a "set your password" screen instead of "invalid credentials" — no token, no email needed, since they already know their own email. This avoids hitting Brevo's send volume for every manually-added member. **Security note to keep in mind when building this**: anyone who knows the email could currently claim the account before the real person logs in — worth deciding whether to add any time-limiting or whether MISA sharing login instructions promptly is sufficient mitigation.

## Reference: Zambia's provinces/districts, tier structure, PrimePay integration
- Zambia's 10 provinces / 116 districts live in a single constants file — check for it in the frontend source before hardcoding location data anywhere.
- Membership tiers (bronze/silver/gold/student/institutional/associate) are DB-driven via `membershipconfig` table, not hardcoded — check `getTierFeeFromDb` pattern before adding new tier logic.
- A full reusable PrimePay integration guide (mobile money + card flows, the core `primePayIntegration.ts` module, security rules around callback verification) was written out this session for reuse in a different application (subscription/donation/welfare/shop use case) — ask the user if they still have that file if payment integration comes up again.
