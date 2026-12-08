# MISA Membership Platform — Final Handoff Document
**Date:** July 4, 2026
**Server:** root@185.230.64.131 — srv422003
**App path:** /home/misamembership/htdocs/misamembership.online
**Stack:** React/Vite/TS (src/ → dist/, nginx) + Node/Express/Prisma/MySQL (server/src/server.ts → server/dist/server.js)
**PM2:** misa-server (id 0), port 3002
**DB:** MySQL misamdb @ 127.0.0.1:3306, user misam
**State:** Fresh data wipe done. 2 real admins only. All mock/test data cleared.

---

## ADMIN ACCOUNTS (rotate passwords before real handover)
- par@misazambia.org.uk / <redacted> — Micheal Njovu
- pacb@misazambia.org.uk / <redacted> — Clare Tembo

---

## BUILD & DEPLOY COMMANDS
```bash
# Frontend only
cd /home/misamembership/htdocs/misamembership.online
npm run build
# Then hard-refresh browser (Ctrl+Shift+R)

# Backend only
cd /home/misamembership/htdocs/misamembership.online/server
npm run build && pm2 restart misa-server
# Wait ~2s before testing

# DB backup (run before any risky change)
cd /home/misamembership/htdocs/misamembership.online/server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
mysqldump -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > /home/misamembership/db-backups/misamdb_$(date +%Y%m%d_%H%M%S).sql
unset DBPASS
```

---

## ✅ FULLY DONE — VERIFIED

### Security
- JWT fails loud if JWT_SECRET missing
- All membership-config write routes require admin role
- Rate limiter trust-proxy fix applied
- Card payment /return self-activation vulnerability closed
- Tier eligibility enforced server-side — individuals can only pay their exact assigned tier (403 on any other)
- Upload hardened: PDF/PNG/JPEG only, 10MB max, clean 400 errors

### Payments
- Card payments removed — Mobile Money only
- Airtel/Zamtel/MTN payment channel tiles shown
- Members see only their assigned tier after KYC approval — no free-choice plan menu

### Analytics & Audit
- Recent Activity shows only completed and failed payments
- Audit logs fixed (auth header was missing)
- Logout shows real name not "Unknown"
- IP and user-agent captured on login/logout/KYC submit/payment initiate/approval

### Admin
- Permissions and Monitoring tabs removed
- 2 real admins seeded

### Member Number (Batch D)
- Schema: memberNumber String @unique added, db push done
- Generated as MZ-YYYY-NNNN on first subscription activation (idempotent)
- Returned in /me, register, login responses
- Shown on certificate and Overview "My Membership" card
- First activated member after wipe = MZ-2026-0001

### Overview State Banners (Batch C)
- 5 state banners working: draft / pending / approved-not-active / active / expired
- Active banner shows MZ number
- No more false "subscription expired" on brand new accounts

### Certificate (Batch E)
- Red award rosette removed
- Blue MISA official seal added (pure CSS, no image dependency)
- Admin-configurable signatories via SystemConfig table
- Settings tab built with signatory editor (name, title, cursive name per signatory)
- GET /api/config/certificate (public) and PUT (admin-only) routes live

### Responsive Polish (Batch F)
- Sidebar breakpoint changed from md to lg (slides in below 1024px)
- Main content padding: px-4 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-8
- Certificate mobile scaling fixed — no more white gap below on small screens

### Backup Engine (Batch G)
- Real mysqldump engine: POST /api/backup/run, GET /api/backup/list, GET /api/backup/download-file/:id, PUT /api/backup/reminder
- Backups write to /home/misamembership/db-backups/
- Verified: creates real .sql files on disk
- Weekly reminder toggle working
- NOTE: BackupManager.tsx frontend still needs to be replaced (see Bug 1 below)

### KYC Documents (Admin)
- Admin can view documents inline (modal preview for images and PDFs)
- Admin download button works (was a dead no-op before)

---

## ❌ BUGS TO FIX NOW (no external dependencies)

### Bug 1 — Backup frontend showing old fake UI
**What:** Backup & DR tab still shows the old 4-tab fake UI (Backups/Configurations/Restore/Disaster Recovery) with fake config cards. The new backend is done but the frontend was never replaced.
**Fix:** Replace src/components/dashboard/BackupManager.tsx with a new simplified single-panel component. It should use only:
- POST /api/backup/run → "Back up now" button
- GET /api/backup/list → list of real backups (date, size, status, download button)
- GET /api/backup/download-file/:id → download button per backup (fetch→blob, needs Authorization header)
- PUT /api/backup/reminder → weekly reminder toggle Switch
Then: npm run build, hard-refresh.

### Bug 2 — Audit date filter inputs invisible
**What:** The date range filter inputs on the Audit Logs page have invisible text — white text on white/light background. The inputs are completely blank.
**Fix:** Find the date input elements in the audit logs component. Add color: var(--text-primary) explicitly. Also check input[type="date"] background — if it's hardcoded white or light, that needs to use var(--surface-1) instead. Also check ::-webkit-calendar-picker-indicator colour.

### Bug 3 — KYC upload: filename overflows into Attached badge
**What:** After uploading a document in the KYC form, the filename text runs into the green "Attached" badge on narrow screens. Also the preview modal auto-opens immediately after upload which is jarring.
**Fix:**
1. Add overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: calc(100% - 90px) to the filename element inside each document row.
2. Remove auto-open of preview modal on upload. Let users click the filename/thumbnail to open the preview instead. Upload should just mark the row as "Attached" and stop.

### Bug 4 — Logout-on-refresh (deferred, needs browser check)
**What:** Server proven clean — login 200, /me 200 with correct Authorization header via both direct and nginx. Bug is client-side only.
**How to diagnose:** Open DevTools → Network → refresh the page → find the /api/auth/me request → check: is Authorization: Bearer eyJ... present in the request headers, or does it say Bearer null or is the header absent?
**Likely cause:** Browser cache serving old bundle, or token read timing on mount.
**Fix:** Depends on diagnosis result. Paste the Network tab finding and Claude Code will fix it.

---

## ❌ FEATURES NOT YET BUILT

### 1. Email system
**Status:** Blocked — waiting for SMTP credentials from MISA.
**What's needed from MISA:** The SMTP settings for their @misazambia.org.uk domain email (host, port, username, password). Whoever hosts misazambia.org.uk email (Google Workspace, Microsoft 365, or their web host) provides these.
**What gets built once credentials arrive:**
- nodemailer wired to their domain SMTP (not Gmail — sends from noreply@misazambia.org.uk or info@misazambia.org.uk)
- Emails triggered at: registration confirmation, KYC submitted, KYC approved, KYC rejected (with reason), payment received/subscription activated, subscription expiring (30/7/1 days), subscription expired
- All email content configurable — not hardcoded strings
**Note:** Resend and Brevo both support standard SMTP — if MISA wants to use one of these instead of their own mail server, just drop in those SMTP credentials. No code change.

### 2. Password recovery
**Status:** Blocked — depends on email system (#1).
**What gets built:**
- POST /api/auth/forgot-password — accepts email, generates time-limited token, emails reset link
- POST /api/auth/reset-password — validates token, sets new password, invalidates token
- Frontend: Forgot Password page (/forgot-password) and Reset Password page (/reset-password?token=...)
- Token expires in 1 hour, one-use only

### 3. Admin password rotation script
**Status:** Ready to build — no external dependency.
**What gets built:** A Node script to run on the server that updates both admin passwords to new secure values. Run it with: node -r ts-node/register src/scripts/rotatePasswords.ts
**Do this before handover.**

### 4. /uploads auth-gating
**Status:** Ready to build — no external dependency.
**What:** KYC documents are currently served statically by nginx with no auth. Filenames are timestamp-random so not easily guessable, but any URL can be accessed without login.
**Fix:** Gate /uploads behind authentication. Middleware checks: is the requester an admin (full access to all documents), OR is the requester the member who uploaded this document (their userId matches the document record)? If neither — 401/403.

### 5. Associate membership
**Status:** Ready to build — no external dependency.
**What:** Associate members pay 50% of the tier they apply under. They are media training institutions, journalists' associations, or organisations sharing MISA's values. Not a separate tier — a discount modifier.
**What gets built:**
- Registration: Add "Associate / Institutional" as a fourth account type option (alongside Individual, Organization, Student). When selected, the member is flagged as associate in the DB.
- Server-side: when an associate member initiates payment, the fee is automatically halved from the configured tier fee. This is enforced server-side, not just in the UI.
- Admin: Associate filter in member directory, associate badge on member cards.
- KYC form: associate-specific section asking for organisation name, type (training institution / journalists association / aligned organisation), and contact person.

### 6. Admin subscription management
**Status:** Ready to build — no external dependency.
**Three parts:**
- **Tier change modal:** Admin clicks "Change Tier" on a member's profile. A modal opens showing current tier, a dropdown for new tier, new price, a required reason field, and effective date (immediate or at next renewal). On confirm: cancels old subscription, creates new one, logs to audit, emails member (depends on #1 for email).
- **Validity adjustment modal:** Admin clicks "Adjust Validity". Modal shows current end date, a date picker for new end date, required reason. On save: updates subscription endDate, logs to audit.
- **Expiring soon widget:** On Analytics page, add an "Expiring in 30 days" count card. On Members page, add an "Expiring Soon" filter option.

### 7. Renewal reminders
**Status:** Blocked — depends on email (#1). In-app portion can be built now.
**In-app (build now):**
- Daily check (setInterval or admin-triggered) for subscriptions where endDate is within 7 days and status is active
- Create an announcement record targeted at that specific member via the existing target: 'custom' + recipientIds pattern
- This surfaces in their Notifications tab automatically — no new UI
**Email (after #1):**
- node-cron daily job at 8am
- Emails at 30 days, 7 days, 1 day before expiry — distinct message each time
- Email after expiry: "Your membership has expired" with renew link
- Track lastReminderSentAt on subscription model to avoid duplicate sends

### 8. Certificate PDF generation
**Status:** Ready to build — no external dependency.
**What:** On subscription activation, upsertMembershipCertificate creates a DB record pointing to /uploads/certificates/cert_userId.pdf — but that file is never generated. The certificate is only a React component on screen (printable but not a real file).
**Fix:** On activation, use puppeteer server-side to render the certificate component to a real PDF and save it to the path in the DB record. The download button then serves a real file.

### 9. PrimePay production credentials
**Status:** Blocked — external. PrimePay must verify and issue production keys after demo.
**What:** Change PRIMEPAY_CARD_BASE_URL in server/.env from test URL to production HTTPS URL. No code change — config only. Do this the moment PrimePay issues credentials.

---

## 🎨 UI FIXES STILL NEEDED

### Fix A — Admin sidebar: merge from 11 to 7 items
**Current:** Overview, Members, Approvals, Membership Tiers, Analytics, Backup & DR, Audit Logs, Announcements, Settings, Notifications, Profile
**Merged:**
- Members absorbs Approvals (Approvals becomes a tab inside Members — it already works as a tab)
- System = Backup & DR + Audit Logs (one sidebar item, two tabs inside)
- Settings absorbs Membership Tiers (tier config is a settings item)
- Announcements moves inside Overview page or a lightweight Communications section
**Result:** Overview / Members / Analytics / System / Settings / Notifications / Profile — 7 items

### Fix B — Stats cards: 2×2 grid on mobile
**Current:** Four stat cards (Total Members, Active, Pending, Suspended) stack single-column on mobile, wasting vertical space.
**Fix:** grid-template-columns: repeat(2, 1fr) on the stats container so they sit 2×2 on all screen sizes.

### Fix C — Member directory filter row overflow on mobile
**Current:** "All Status" filter is visible but "All Tiers" and "All Categories" are cut off — filter row overflows horizontally.
**Fix:** Add flex-wrap: wrap to the filter row, or collapse all three into a single "Filter" dropdown/sheet on mobile.

### Fix D — Student KYC form: institution fields
**Note:** Registration correctly tags the user as "student" — no change needed there. The student-specific fields belong in the KYC form.
**Fix:** When membershipCategory === 'student' in the KYC form, show:
- Institution/University Name (required)
- Programme/Course of Study (required)
- Year of study
- Expected graduation date
- Supervisor/Lecturer name and email (these serve as the institutional endorsement contact)
- A note: "Your institution will be contacted to verify your enrolment and endorse your application."
- Institution Endorsement Letter upload (separate from the standard Recommendation Letter)

---

## 📌 OPERATIONAL CHECKLIST (before handover)
- [ ] Run a real backup using the new "Back up now" button (after Bug 1 frontend is fixed)
- [ ] Confirm backup .sql file exists in /home/misamembership/db-backups/
- [ ] Rotate admin passwords (Bug 3 script, or manually via the DB)
- [ ] Add logo PNGs to public/ — airtel.png, zamtel.png, mtn.png (coloured initial badges show until these exist)
- [ ] Get SMTP credentials from MISA for @misazambia.org.uk email
- [ ] Diagnose logout-on-refresh using DevTools → Network check
- [ ] Confirm PrimePay demo date and production credentials timeline

---

## ⚙️ WORKING CONVENTIONS (critical for Claude Code sessions on server)
- Edit with Python3 heredocs, NOT sed (bash ! history-expansion breaks the shell)
- Best edit pattern: locate by unique content, walk to block boundaries, replace. Never hardcoded line numbers — they drift.
- cat -A to see real whitespace before editing tricky blocks
- JSX single-root rule: adding siblings in a ternary needs a fragment <>...</>
- Grep-verify changes in BOTH source AND dist before concluding
- After pm2 restart, sleep 2 before curl-testing
- Run TS scripts with: node -r ts-node/register src/script.ts
- Prisma uses db push (not migrate). @unique on nullable column: answer y to the prompt
- Always take a mysqldump backup before any risky schema or data change
- Local zip is stale — all edits are on the server. Always grep server first, write against real text.

---

## REMAINING WORK — PRIORITY ORDER

**This week (no external dependency):**
1. Bug 1 — Replace BackupManager.tsx frontend, rebuild
2. Bug 2 — Audit date filter invisible text fix
3. Bug 3 — KYC upload filename overflow + modal behaviour
4. Bug 4 — Diagnose logout-on-refresh (2-min browser DevTools check)
5. Fix A — Admin sidebar merge to 7 items
6. Fix B — Stats cards 2×2 grid
7. Fix C — Filter row mobile wrap
8. Feature: /uploads auth-gating (admin OR owner)
9. Feature: Associate membership (50% modifier)
10. Feature: Admin subscription management (tier change modal, validity modal, expiring-soon widget)
11. Feature: Renewal reminders in-app layer (no email needed)
12. Feature: Certificate PDF generation
13. Feature: Admin password rotation script
14. Fix D — Student KYC form institution fields

**When MISA provides SMTP credentials:**
15. Email system (nodemailer, @misazambia.org.uk SMTP)
16. Password recovery (forgot/reset flow)
17. Renewal reminders email layer

**When PrimePay issues production credentials:**
18. Swap PRIMEPAY_CARD_BASE_URL in .env to production HTTPS URL
