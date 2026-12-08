# MISA Zambia Membership Platform — Handoff v6

**Live system:** misamembership.online
**Stack:** React/Vite/TypeScript frontend + Node/Express/Prisma/MySQL backend
**Server access:** user runs commands via SSH and pastes output — Claude has no direct access. Always give copy-pasteable bash/SQL, wait for pasted output, then act.
**Two admins:** Micheal Njobvu (par@misazambia.org.uk), Clare Tembo (pacb@misazambia.org.uk)
**Backup location:** `~/pre-wizard-backup-20260902/` (src, server-src, DB dump)

## Working conventions
- **LIVE production system with real members and real payments.** Always `mysqldump` before schema changes or bulk data ops. Never destructive SQL without confirmation.
- User pastes terminal output after each command — build next command based on actual output, don't assume.
- Prefer surgical python3 edits (`assert count==1` patterns) over whole-file rewrites.
- Backend changes: `npm run build` then `pm2 restart misa-server` (restart required).
- Frontend changes: `npm run build` (deploys immediately, no restart).
- Python find-and-replace "anchor found 0x" = whitespace mismatch — `cat -A` or `sed -n` to inspect before retrying.
- No git repo on server. Backups are manual file copies. Worth setting up git eventually.
- Database has mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_0900_ai_ci`) — use hardcoded strings in SQL, avoid `SET @var` patterns.

## Completed — previous sessions (v5 and earlier)
1. **Tier-key bug:** `institution` vs `institutional` typo eradicated across codebase and database (code fixed earlier, DB records cleaned this session — 20 rows corrected).
2. **Registration duplicate-email handling** — clear error instead of generic failure.
3. **Admin Payments view** — member name, amount, method, status, transaction ID. PrimePay narration includes member name.
4. **Email migrated from Gmail to Brevo** — domain authenticated (DKIM, DMARC). Sender: `noreply@misamembership.online`.
5. **Add New Member (admin)** — P2002 duplicate detection with clear 409 error. Server-side Prisma error logging.

## Completed — this session (v6, Sep 2 2026)

### 6. Registration wizard (was open item #2)
**Problem:** Old flow was two steps — Register.tsx created account, then Dashboard showed "Submit KYC" link to KycApplicationForm.tsx. Most people registered but never returned for KYC (85 accounts still in `draft` status).

**Solution:** 3-step registration wizard (`src/pages/RegistrationWizard.tsx`, ~1025 lines):
- **Step 1:** Account basics (name, email, password, category: Individual/Student/Organisation)
- **Step 2:** Category-specific KYC (personal/employment/supervisor for individual/student; institution details/contacts for institutional; province/district for all). Step 2 adapts completely based on category selected in Step 1.
- **Step 3:** Document uploads (category-specific required docs) + consent + submit

Key behaviors:
- Account created on Step 1 (existing `/api/auth/register` route)
- Step 2 data saved to `localStorage` — survives page refresh/connection drops on patchy mobile
- Login with `registrationStatus='draft'` or `'requires_info'` → redirected to `/register`, resumes at last step
- Final submit reuses existing `/api/applications`, `/api/documents/upload`, `/api/members/:id` routes
- Compliance validation (restricted occupations, state media) enforced server-side, violations surfaced in wizard
- Old Register.tsx kept intact as rollback (commented route in App.tsx, `REGISTRATION_PAUSED` flag)
- Step 1 UI widened to max-w-2xl with side-by-side fields (email+phone, password+confirm) for desktop

**Files changed:**
- `src/pages/RegistrationWizard.tsx` — NEW
- `src/App.tsx` — `/register` route swapped (old commented as backup)
- `src/pages/Login.tsx` — draft/requires_info users redirect to `/register`; set-password UI for null-password members
- `src/pages/Register.tsx` — UNCHANGED, kept as rollback option

**Rollback:** In App.tsx swap route back to `<Register />`, run `npm run build`.

### 7. Set-password flow for admin-added members (was open item #3)
**Problem:** Admin-added members have `password = NULL`. Login showed "Invalid credentials" — no way to activate account.

**Solution:** Secure token-based flow:
- Login detects null password → returns `403 PASSWORD_NOT_SET`
- Frontend auto-sends reset email (reuses forgot-password infrastructure)
- Shows "Check Your Email" screen with mail icon + resend button
- Member clicks link → `/reset-password?token=xxx` → sets password securely
- Cannot hijack account by just knowing email (no inline password form)

**Backend additions:**
- `POST /api/auth/set-password` route (validates token, hashes password, returns JWT for auto-login)
- Login route checks null password before requiring password field
- Login returns `403 PASSWORD_NOT_SET` (distinct from `401 Invalid credentials`)

### 8. Email system overhaul
**Changes made:**
- Welcome email moved from registration Step 1 to Step 3 application submit (no longer fires mid-wizard)
- Welcome email template updated — says "application submitted, under review" (removed old "next step is KYC" text)
- `memberInviteEmail` wired into Add Member route — admin-added members automatically receive invite with 24hr "Set my password" link
- Login null-password flow sends reset email (secure token) instead of showing inline password form
- Announcement emails confirmed working (already wired at line ~3404 of server.ts)

**Complete email inventory:**

| Template | Trigger | Notes |
|---|---|---|
| `welcomeEmail` | Wizard Step 3 submit | "Application submitted, under review" |
| `memberInviteEmail` | Admin adds member via Add Member | 24hr setup link, auto-sent |
| `passwordResetEmail` | Forgot password / null-password login | 1hr expiry token |
| `applicationApprovedEmail` | Admin approves application | Tells member to log in and pay |
| `applicationRejectedEmail` | Admin rejects application | Includes rejection reason |
| `infoRequestedEmail` | Admin requests more info | Links to dashboard |
| `applicationUnderReviewEmail` | Admin marks under review | Status notification |
| `paymentReceiptEmail` | Payment confirmed via PrimePay | Shows tier, amount, member ID |
| `announcementEmail` | Admin sends announcement | Broadcasts to target members |

### 9. Data cleanup
- Fixed 20 user records with `membershipTier = 'institution'` → `'institutional'` (legacy typo from before code fix). Zero remaining.

## Current system state (Sep 2 2026)
- **241 total users** (2 admins, 239 members)
- 147 approved, 85 draft (old flow — will resume at wizard Step 2 on next login), 7 under review, 1 submitted, 1 requires_info
- Registration wizard live at `/register`
- All existing features (login, dashboard, payments, certificates, admin panel, announcements) unaffected and verified working

## Open items

### 1. Email not reaching misazambia.org.uk
Admin Micheal Njobvu's own domain. Brevo shows Sent → Delivered → "First opening" same minute = automated security scanner intercepting before human sees it (common with Microsoft 365 Safe Links). **Next step:** ask whoever manages misazambia.org.uk email what platform it runs on, check quarantine/security hold (not just Spam folder).

### 2. 85 draft members from old flow
Already have accounts but never completed KYC under the old two-step system. On next login they'll be automatically redirected to the wizard at Step 2. No manual action needed. Consider sending a bulk email campaign inviting them back to complete registration now that the process is streamlined.

### 3. No git repository
All changes are direct edits on the live server with manual file backups. Worth setting up git for safer deployments, branching, and rollback.

### 4. Database collation mismatch
MySQL has mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_0900_ai_ci`). Causes errors when using `SET @var` in SQL queries (collation comparison fails). Workaround: use hardcoded strings instead of variables. Worth standardizing collation across all tables in a maintenance window.

### 5. Frontend bundle size
Vite build warns about 866KB JS bundle exceeding 500KB limit. Consider code-splitting with dynamic `import()` for routes (dashboard, wizard, admin panels) if page load performance becomes an issue.

## Reference
- **Zambia locations:** 10 provinces / 116 districts in `src/constants/zambia.ts` (single source of truth — add new districts here)
- **Membership tiers:** bronze/silver/gold/student/institutional/associate — DB-driven via `membershipconfig` table. Check `getTierFeeFromDb` pattern before adding tier logic.
- **PrimePay integration:** Full reusable guide (mobile money + card flows, `primePayIntegration.ts` module, callback verification) written in a previous session — ask the user if they still have that file.
- **Server:** PM2-managed Node process `misa-server` on port 3002. Logs: `pm2 logs misa-server` or `/root/.pm2/logs/misa-server-*.log`.
- **SMTP:** Brevo credentials in `server/.env` (SMTP_HOST/PORT/USER/PASS/FROM).
