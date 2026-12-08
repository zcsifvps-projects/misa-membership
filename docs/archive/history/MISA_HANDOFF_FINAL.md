# MISA Membership Platform — Handoff (pre-testing)

**Last updated:** July 4, 2026
**Server:** `srv422003` — `root@185.230.64.131`
**App path:** `/home/misamembership/htdocs/misamembership.online`
**Stack:** React/Vite/TS (`src/`, nginx-served from `dist/`) + Node/Express/Prisma/MySQL (`server/src/server.ts` → `server/dist/server.js`)
**PM2:** `misa-server` (id 0), **port 3002** (nginx proxies `/api` + `/uploads`)
**DB:** MySQL `misamdb` @ 127.0.0.1:3306, user `misam`
**Status:** Data wiped to fresh state. 2 admins only. Ready for testing.

## Admin accounts (ROTATE before real handover)
- `par@misazambia.org.uk` / `<redacted>` — Micheal Njovu
- `pacb@misazambia.org.uk` / `<redacted>` — Clare Tembo

## Build/deploy
- Frontend: `cd <app> && npm run build` (nginx serves dist/; hard-refresh browser)
- Backend: `cd <app>/server && npm run build && pm2 restart misa-server`
- After restart wait ~2s before curl-testing.

## Backups
- **/home/misamembership/db-backups/** holds .sql dumps. PRE-WIPE backup: `PRE-WIPE_20260704_065519.sql` (restore old data with `mysql ... misamdb < file.sql`).
- In-app: admin "Back up now" runs real mysqldump → downloadable .sql (full DB restore point). Weekly reminder toggle. Does NOT bundle uploaded /uploads files (DB only) — potential enhancement.

---

## ✅ DONE THIS SESSION (all verified)

**Security:** JWT fail-loud; membership-config routes requireAdmin; rate-limiter trust-proxy fix; card /return self-activation vuln closed; **tier eligibility enforced server-side** (individuals pay only their assigned tier, verified 403); upload hardened to PDF/PNG/JPEG + 10MB (verified .txt→400).

**Payments/UI:** card removed (Mobile Money only); Airtel/Zamtel/MTN channel tiles (TODO: add logo PNGs to public/); members see only their assigned tier; **payment messaging made honest** about phone-prompt behavior (PrimePay re-prompts on pending; we can't detect user-cancel — no fake detection).

**Analytics/audit:** feed shows only completed+failed; audit logs fixed (auth header); logout shows real name; IP+user-agent captured (login/logout/submit/payment/approval).

**Admin:** Permissions+Monitoring removed; 2 admins seeded; admin tier="admin".

**Batch C:** Overview state banners (draft/pending/approved/active/expired), active shows MZ-number.
**Batch D:** member number MZ-YYYY-NNNN (schema+gen on activation+API+display on cert/overview).
**Batch E:** cert rosette→blue seal; admin-configurable signatories (systemconfig table, GET/PUT routes, Settings tab UI).
**Batch F:** sidebar md→lg breakpoint; padding scale; cert mobile scaling (no gap). (FIX 10 badge-consolidation skipped — works; audit visuals already fine.)
**Batch G:** REAL backup engine — mysqldump, POST /api/backup/run, GET /list, GET /download-file/:id, PUT /reminder. New simplified BackupManager.tsx UI. Verified real .sql created.

**KYC docs:** admin **View (inline preview modal, img/PDF) + working Download** — replaced a dead no-op button.

**Data wipe:** fresh app. Kept: 2 admins, tier pricing (membershipconfig), cert/backup config (systemconfig), Manual Backups config. Cleared: all members/apps/payments/subs/docs/audit/announcements/backup-records + demo accounts.

---

## ❌ NOT YET STARTED (original checklist)
- Associate membership (fee=50% of tier).
- Admin subscription mgmt (edit expiry, change tier via modal+reason, expiring-30d widget).
- Email system (SMTP/Gmail): registration/KYC/approval/rejection/receipt/reset/renewal.
- Password recovery (forgot/reset + tokens).
- Renewal reminders (in-app + email 30/7/1d + after expiry).
- Certificate PDF generation (real PDF after activation; currently on-screen only).
- PrimePay PRODUCTION credentials (on test creds; no code change until issued).

## 🔑 OPEN ISSUE (deferred, high impact)
**Logout-on-refresh** — server PROVEN clean (login 200; /me 200 with Authorization header direct + via nginx; bundle sends it). Client-side runtime only. Needs 1 browser check: DevTools→Network→refresh→click `me`→is Authorization header present or Bearer null? Likely browser cache (old bundle) or token-read timing on mount.

## 📌 Notes / loose ends
- Logo PNGs → public/ (airtel/zamtel/mtn); until then colored initial badges show.
- Rotate admin passwords.
- `/uploads` served statically WITHOUT auth (KYC docs accessible by direct URL if filename known; filenames are timestamp-random). Mild privacy concern — consider auth-gating /uploads for KYC before real handover.
- Payment repeat-prompt: PrimePay gateway behavior (re-sends USSD push while collection is 283/in-progress); no distinct "cancelled" code exists, so mid-flight cancel can't be detected. Messaging now explains this. Not a code bug.
- First activated member after wipe = MZ-2026-0001.

## Working conventions (for edits)
Python3 heredocs not sed; locate-by-unique-content + walk-to-boundaries (not string anchors — whitespace breaks them); cat -A to see whitespace; JSX siblings in ternary need `<>` fragment; grep-verify source AND dist; `node -r ts-node/register` for scripts; prisma `db push` (answer `y` for new nullable @unique column).
