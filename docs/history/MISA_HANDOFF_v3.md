# MISA Membership Platform — Handoff v3 (Memory File)

**Updated:** July 6, 2026
**Server:** srv422003 — root@185.230.64.131
**App path:** /home/misamembership/htdocs/misamembership.online
**Live:** https://misamembership.online
**Stack:** React/Vite/TS frontend (src/, nginx serves dist/) + Node/Express/Prisma/MySQL backend (server/src/server.ts → server/dist/server.js)
**PM2:** misa-server (id 0), port 3002 (nginx proxies /api + /uploads to app)
**DB:** MySQL misamdb @ 127.0.0.1:3306, user misam
**Backups dir:** /home/misamembership/db-backups/ (PRE-WIPE_20260704_065519.sql = fresh-state restore point)
**CRITICAL:** Claude's sandbox CANNOT reach the server. User (Harriz) runs all commands and pastes output. Grep the server before assuming file contents — local zips are stale.

## Admin accounts (only 2 — ROTATE before handover; typed plaintext during setup)
- par@misazambia.org.uk / <redacted> — Micheal Njovu
- pacb@misazambia.org.uk / <redacted> — Clare Tembo

## Build / deploy
- **Frontend:** `cd <app> && npm run build` (no restart; nginx serves dist/; HARD-REFRESH browser Ctrl+Shift+R — cache is aggressive).
- **Backend:** `cd <app>/server && npm run build && pm2 restart misa-server` (then `sleep 2` before curl).
- **DB backup:** `cd <app>/server; DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|'); mysqldump -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > /home/misamembership/db-backups/misamdb_$(date +%Y%m%d_%H%M%S).sql; unset DBPASS`

## WORKING CONVENTIONS (learned hard — REUSE)
- **Edit with Python3 heredocs, NOT sed** (bash `!` breaks). Avoid `!` in echo/grep.
- Locate by UNIQUE CONTENT, walk to block boundaries; exact multi-line string anchors FAIL on invisible whitespace/blank lines. `cat -A` reveals real whitespace. Assert count==1 before writing (Python writes only at end → failed assert = zero changes = safe).
- **memberService.ts is a CLASS — methods have NO comma between them.** Adding a method with trailing `},` = "Expected identifier but found ','" syntax error. HIT THIS 3x (updateAssociate, updateValidity + earlier). Always end class methods with `}` not `},`.
- **JSX siblings in ternary need fragment `<>...</>`.** Map where a branch ACTUALLY ends (shared sections can follow a ternary).
- **TDZ / hook ordering (CAUSED A FULL WHITE-SCREEN OUTAGE July 6):** In a component body, `useState` declarations MUST come before any `useEffect`/const that references that state var. TypeScript + Vite build do NOT catch cross-statement TDZ in component bodies — it builds clean but crashes at runtime on first render with `Cannot access 'X' before initialization`. ALWAYS hard-refresh the live page after inserting hooks/state to catch runtime TDZ. To debug a minified TDZ: build with `--sourcemap`, then decode `dist/assets/*.js.map` (VLQ) to map the error's generated line:col back to source.
- **Two same-named components can exist in different folders** — verify the IMPORT PATH the parent uses, not just that a file exists. (The backup UI bug: Dashboard imported the OLD `@/components/BackupManager` not the new `@/components/dashboard/BackupManager`.)
- Prisma uses `db push` (not migrate); new nullable/default columns apply cleanly (answer `y` if prompted).
- Bundle hash changing after a rebuild = source actually changed. Identical hash = source unchanged (or you're editing the wrong file).

## ✅ DONE & VERIFIED (through July 6)

### Security
- JWT fail-loud if secret missing; requireAdmin on config routes; trust-proxy fix; card /return self-activation vuln closed; **server-side tier eligibility** (assertTierAllowedForUser — individuals pay only assigned tier, gold→silver=403); upload hardened (multer PDF/PNG/JPEG + 10MB).
- **Payment amount validation is server-authoritative** on both paths (mobile-money active + card dormant): looks up tier fee from hardcoded `server/src/membershipFees.ts`, validates client amount against it. NOTE: two sources of truth for price — `membershipFees.ts` (used for payment validation) vs `membershipconfig` table (admin-editable in Tier Management UI). They MATCH now (Bronze200/Silver300/Gold500/Student100/Institution2000) but editing UI prices won't change payment validation. Not reconciled (works as-is).
- **/uploads AUTH-GATING (KYC docs — IDs/passports/endorsement letters):** was served statically NO auth. Now GET /api/documents/file/:id accepts JWT via Authorization header OR ?token= query (needed for img/iframe), allows admin OR doc owner (doc.userId===requester.id) else 403. Removed static /uploads/documents serving; kept /uploads/certificates open (member's own, shareable). Verified: no-token→401, old path→404. nginx proxies /uploads to app (no static bypass).

### Features
- **Member numbers** MZ-YYYY-NNNN — generated on activation (idempotent), in /me+register+login, shown on cert + overview.
- **Certificate config** — admin-editable signatories (systemconfig table; GET public /api/config/certificate + PUT admin). SettingsTab has the editor. Cert has elaborate blue MISA seal (not the old always-on red rosette).
- **Certificate PDF** — via Print/PDF (window.print → browser "Save as PDF"). Print isolation added: print:hidden on sidebar/topbar/backdrop + global @media print in src/globals.css (hides aside/nav/header/.no-print). Removed dead "Download Jpeg" button. (html2canvas/jspdf NOT used — npm ERESOLVE + native print is higher quality.)
- **Real backup engine** — mysqldump-based. POST /api/backup/run (real dump, MYSQL_PWD env not CLI), /list, /download-file/:id, /reminder (weekly toggle). Simplified single-panel BackupManager (Back up now + due alert + weekly Switch + list w/ blob download). NOT automated daily — it's manual + weekly reminder.
- **3 KYC document sets** (form adapts by applicant type): individual (NRC/Passport, Photo, CV, Recommendation Letter), student (NRC/Passport, Photo, Proof of Enrollment/Student ID, Institution Endorsement Letter), institutional (Cert of Incorporation, Proof of Media Operation). Student field labels adapt (School/Institution Name, Programme, Supervisor). Selection: isInstitutional ? institutional : isStudent ? student : individual.
- **KYC admin preview** — RegistrationApproval View button (inline img/iframe preview Dialog) + working Download (was a dead no-op button before).
- **Associate membership (end-to-end, admin-controlled 50% discount)** — per MISA: associate = half the category fee (media training institutions, journalists' associations). `isAssociate Boolean @default(false)` on user (db push). Server: BOTH payment paths halve fee if associate + validate — tamper-proof. isAssociate flows via /me+login+register selects + types (2 interfaces). Frontend: SubscriptionTab associateFactor=0.5, applyAssoc() on member price display + payment amount. Admin: PATCH /api/members/:id/associate (audit-logged) + memberService.updateAssociate + toggle in MemberList detail + "Associate" badge in list. Members default false (admin-granted only, not self-select).
- **Admin subscription management:** (1) tier change (existing — MemberList dropdown → createSubscription Admin Override). (2) **Validity/expiry editing** — PATCH /api/subscriptions/:userId/validity (admin, REQUIRED reason, audit-logged; creates sub if none active → handles offline bank/cheque/cash payments) + memberService.updateValidity + MemberList detail control (date picker + reason + Update Validity). (3) **Expiring Soon widget** — /api/stats computes expiringSoon (active subs endDate within 30 days) + MemberStats.expiringSoon type + amber card in AnalyticsTab.
- **In-app renewal reminders** — OverviewTab fetches getCurrentSubscription on mount (non-admin), computes daysUntilExpiry, shows amber "Renewal due soon — expires in X days (on date). Renew now" banner when isActiveMember && 0 < days <= 30, button→subscription. IN-APP ONLY (email reminders need SMTP).
- **Sidebar — Hostinger-style collapsible groups** (Sidebar.tsx rewritten). Admin: Overview / Members▾(Directory,Approvals) / Analytics / System▾(Backup&DR,Audit Logs) / Announcements / Settings▾(My Profile,Membership Tiers,Certificate) / Notifications. Member: Overview / Subscription / Submit KYC / Settings▾(My Profile) / Notifications / My Certificate. Each child = existing Dashboard case (no component nesting). Groups auto-expand on active child; chevron rotates. GroupHeader uses `<Button variant ghost className="w-full justify-start">` so icons align with flat items (was px-3 vs Button px-4 = 4px misalign — FIXED). DECISION: Announcements + Notifications stay separate top-level (Notifications is everyone, Announcements admin-only; grouping single items is worse UX). Permissions + Monitoring sections were REMOVED entirely.
- **Bug fixes:** logout-on-refresh (ProtectedRoute now checks isLoading before redirect); audit date inputs visible (text-gray-900 [color-scheme:light]); KYC filename overflow (truncate/min-w-0); stats cards 2×2 mobile; member filter row flex-wrap.

### DATA STATE
- **FULL WIPE executed** (fresh state). Kept: 2 admins only (par@, pacb@), membershipconfig (6 tier rows), systemconfig (cert+backup settings), "Manual Backups" backupconfig. Cleared all members/apps/payments/subs/docs/audit/announcements. First activated member after wipe = MZ-2026-0001.

## ⏳ REMAINING FOR PRODUCTION-READY

### SMTP / Email (IN PROGRESS — just starting)
- **Provided email:** misamembership@outlook.com (Outlook.com, NOT the @misazambia.org.uk domain originally assumed).
- **Outlook SMTP:** host smtp-mail.outlook.com (or smtp.office365.com), port 587 STARTTLS. Microsoft often blocks basic auth → likely needs an **APP PASSWORD** (generate in Outlook account security after enabling 2-step verification), NOT the regular account password. Free Outlook has ~300/day send cap.
- **Caveat flagged to user:** sending from a generic @outlook.com looks less official + more spam-prone than a domain address; worth confirming with MISA if they want @misazambia.org.uk eventually. User chose to proceed with the Outlook account as provided.
- **PLAN (not yet built):** install nodemailer + types; create server/src/mailer.ts reading SMTP_* keys from .env, `sendEmail(to,subject,html)`, FAILS GRACEFULLY if unconfigured (logs, never crashes — in-app notifications keep working). Add SMTP_* placeholder keys to server/.env. Hook emails into: registration confirmation, KYC received, approval, rejection, payment receipt, renewal reminder. Build backend-only (no frontend touch → can't cause another white-screen). Test send via the Outlook account first, then wire events one by one. NEXT RECON (was about to run): grep nodemailer in server/package.json; existing mail code; `.env` key NAMES via `grep -oE "^[A-Z_]+=" server/.env`; approval/registration handlers.

### Password recovery (needs SMTP first)
- forgot/reset flow + 1hr tokens + pages. Blocked on email working.

### Renewal reminder EMAILS (needs SMTP)
- In-app layer done. Email layer (30/7/1-day) needs SMTP.

### Admin password rotation script (quick, no SMTP)
- Rotate the 2 admin passwords (typed plaintext during setup) before real MISA handover. NOT built yet. (Distinct from member password RESET which needs SMTP.)

### PrimePay production credentials (config only)
- Swap test→prod keys in server/.env when PrimePay issues them after MISA demos. Card payment code is dormant (UI removed) but intact + associate-aware — resume properly later, DON'T delete.

## FEES (confirmed vs MISA official site)
Gold K500 (>10yr), Silver K300 (5-9yr), Bronze K200 (<5yr), Student K100, Institutional K2000. Associate = 50% of chosen category. State-owned media + police/military/secret-service prohibited from individual membership. Payment: Mobile Money (Airtel/MTN/Zamtel) live; also bank transfer/cheque/cash offline (admin sets validity manually). Card via PrimePay pending prod keys.

## DELIVERABLES PRODUCED (in /mnt/user-data/outputs/)
- MISA_HANDOFF_v3.md (this file — most current)
- MISA_Demo_Script_Updated.md (accurate demo script: full walkthrough + adding old members via validity tool + backup/restore explanation + honest closing on the 3 outstanding items: SMTP/email, password reset, PrimePay keys)
- Earlier: MISA_HANDOFF_v2.md, MISA_MEMORY.md, MISA_HANDOFF_FINAL.md

## RECENT INCIDENT (July 6) — for context
Site went down (ERR_CONNECTION_TIMED_OUT) — was a Hostinger VPS outage (SSH also down); recovered on its own / hPanel. THEN a separate white-screen: TDZ crash in OverviewTab.tsx (renewal-reminder edit put useEffect+daysUntilExpiry BEFORE the `const [subEndDate] = useState()` line → "Cannot access 'S' before initialization"). Fixed by reordering useState above its usage. Bundle hash changed dgonk_NR→DOoRe1u0 confirming fix. Site loads fine now. Lesson: always hard-refresh live page after hook edits; builds don't catch component-body TDZ.
