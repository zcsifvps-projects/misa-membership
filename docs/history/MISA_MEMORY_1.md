# MISA Membership Platform — Session Memory & Handoff

**Last updated:** July 3, 2026 (checkpoint — mid Batch G)
**Server:** `srv422003` — `root@185.230.64.131`
**App path:** `/home/misamembership/htdocs/misamembership.online`
**Stack:** React/Vite/TS frontend (`src/`, served by nginx from `dist/`) + Node/Express/Prisma/**MySQL** backend (`server/src/server.ts` → `server/dist/server.js`)
**PM2 process:** `misa-server` (id 0) — **runs on port 3002** (nginx proxies `/api` + `/uploads` here)
**DB:** MySQL `misamdb` @ `127.0.0.1:3306`, user `misam`
**DB backups dir:** `/home/misamembership/db-backups/` (3 backups exist; newest from the new backup engine)

---

## ⚙️ WORKING CONVENTIONS (critical — learned the hard way)

- **Two separate builds.** Frontend: `cd <app> && npm run build` (no PM2 restart; nginx serves dist/; hard-refresh browser). Backend: `cd <app>/server && npm run build && pm2 restart misa-server`.
- **Edit with Python3 heredocs, NOT sed** (bash `!` history-expansion breaks the shell). Avoid `!` in echo/grep too.
- **Best edit pattern (RELIABLE): locate by UNIQUE CONTENT, walk up/down to block boundaries, replace found indices.** Exact multi-line string anchors FAIL constantly due to invisible whitespace / blank lines. Hardcoded line numbers drift. Always `assert` boundaries before writing (Python writes only at end → failed assert = zero changes = safe).
- **cat -A to see real whitespace** before editing a tricky block (reveals blank lines, tabs, trailing spaces that sed display hides).
- **JSX single-root rule:** adding siblings inside a ternary/conditional needs a fragment `<>...</>`. Before wrapping, map where the branch ACTUALLY ends (may be past the first close — there can be shared sections after the ternary).
- **grep-verify changes landed in BOTH source AND dist before concluding.** PM2 runs dist/.
- **After `pm2 restart`, `sleep 2` before curl-testing** (premature curl → empty response → JSON parse errors; not a real failure).
- **Run one-off TS scripts with** `node -r ts-node/register src/script.ts` (`.bin/ts-node` has a perms issue).
- **Prisma uses `db push` (not migrate).** Adding a `@unique` column prompts a data-loss warning — answer `y` for a NEW nullable column (existing rows NULL; MySQL allows multiple NULLs in unique). Run `db push` WITHOUT `| tail` so you see the prompt. Take a mysqldump backup first.
- **My local zip is STALE** — all edits are on the server. Every fix: grep the server first, write against real text.

### DB backup command
```bash
cd /home/misamembership/htdocs/misamembership.online/server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
mysqldump -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > /home/misamembership/db-backups/misamdb_$(date +%Y%m%d_%H%M%S).sql
unset DBPASS
```

### Admin accounts (ROTATE before real handover — typed in plaintext during setup)
- `par@misazambia.org.uk` / `<redacted>` — Micheal Njovu
- `pacb@misazambia.org.uk` / `<redacted>` — Clare Tembo

---

## ✅ COMPLETED THIS SESSION

### Security & integrity
- JWT fallback secret → fails loud if `JWT_SECRET` missing.
- Membership-config write routes → `requireAdmin`.
- Rate-limiter `X-Forwarded-For` crash fixed via `app.set('trust proxy', 1)`.
- Card `/return` self-activation vulnerability CLOSED (verifies real status via `fetchCollectionStatus`).
- **Tier eligibility enforced server-side** (`assertTierAllowedForUser` ~line 584): individuals pay ONLY their exact assigned tier. Verified gold→silver = HTTP 403.
- Upload hardened: multer `fileFilter` = PDF/PNG/JPEG only + 10MB, clean 400s. Verified .txt→400. Frontend note added.

### Payments / member UI
- Card payments removed from UI (Mobile Money only, button "Pay with Mobile Money").
- Payment channels → Airtel/Zamtel/MTN tiles. **TODO: add `airtel.png`/`zamtel.png`/`mtn.png` to `public/`.**
- Members see ONLY their assigned tier after approval (Available Plans gated on `isApproved`).

### Analytics / audit
- Recent Activity feed shows only completed+failed payments (no pending-as-completed).
- Audit Logs fixed (was missing Authorization header).
- Audit logout "Unknown" → real name from DB.
- Audit IP + user-agent captured on login/logout/submit/payment-initiate/approval (verified real IP via nginx).

### Admin cleanup
- Permissions + Monitoring sections fully removed.
- 2 admins seeded (see above). Admin `membershipTier` set to "admin".

### Batch D — Member number MZ-YYYY-NNNN ✅
- Schema `memberNumber String? @unique` added + `db push`. Generated in `activateSubscription` (idempotent). In `/me`, register, login responses + types. Certificate shows it (`user.memberNumber || 'Pending Assignment'`); Overview "My Membership" card shows Member ID + payment-reference note. Existing members show "Pending activation" until they activate.

### Batch C — Overview state banners ✅
- OverviewTab: state vars (`isDraftMember` etc., lines ~40-44) + 5 context banners (draft/pending/approved-not-active/active/expired) fragment-wrapped at top of member branch. Active banner shows `MZ-...`.

### Batch E — Certificate ✅
- E1: always-on red rosette REMOVED; elaborate blue MISA seal added (JSX + CSS in MembershipCertificate.tsx).
- E2: admin-configurable signatories. New `systemconfig` table (key/value). 6 seeded defaults (Austin Kayanda / Dyson Goma). Routes: `GET /api/config/certificate` (public), `PUT` (admin). Certificate takes 6 signatory props; Dashboard fetches config + passes them. New **admin Settings tab** (`SettingsTab.tsx`) with signatory editor → saves via PUT. Sidebar "Settings" nav button (admin-only). All verified.

### Batch F — Responsive polish ✅ (partial by design)
- FIX 5: sidebar breakpoint `md:`→`lg:` (Sidebar.tsx + Dashboard.tsx overlay/topbar). Now slides in below 1024px.
- FIX 6: main padding → `px-4 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-8`.
- FIX 7: certificate mobile scaling — scale the inner `.certificate-outer` + wrapper height = scaled height (no more negative-margin gap). Smallest breakpoint bumped 0.35→0.42.
- FIX 10 (badge consolidation): SKIPPED — badges work, touches 6 files, not worth the risk.
- Audit visual bugs: already handled in current code (stale bug report) — left as-is.
- Backup tab overflow: deferred (Batch G replaces that UI).

### Confirmed already-correct (docs STALE — verify before "fixing")
- Student → student tier: already works (Register maps accountType→tier; approval preserves).
- Payment activation gating: only on confirmed `completed`; callbacks verify PrimePay creds; idempotent via `!subscriptionId`.
- `/api/stats` revenue: already filtered to completed-only.

---

## ⏳ IN PROGRESS — Batch G (real backup engine) — BACKEND DONE, FRONTEND PENDING

**Decision:** real mysqldump backups of all data, on-demand + weekly REMINDER (not a cron job). Simpler UI.

**DONE (backend, tested working):**
- `/usr/bin/mysqldump` confirmed. Backups write to `/home/misamembership/db-backups/`.
- Added to server.ts (before the old `/api/backup/configs` route): `import { execFile } from 'child_process'` + these routes:
  - `POST /api/backup/run` (admin) — real mysqldump, records real size/timestamp in `backup` table (attaches to a single auto-created "Manual Backups" `backupconfig` to satisfy FK). Uses `MYSQL_PWD` env (not CLI arg) for the password. Also writes `backup_last_run` to systemconfig.
  - `GET /api/backup/list` (admin) — real backups newest-first + reminder info (`lastRun`, `daysSinceLastBackup`, `reminderEnabled`, `reminderDue` = enabled && ≥7 days).
  - `GET /api/backup/download-file/:id` (admin) — streams the .sql.
  - `PUT /api/backup/reminder` (admin) — toggle `backup_reminder_enabled` in systemconfig.
- Helpers added: `parseDbUrl()`, `humanSize()`, `getManualBackupConfigId()`.
- VERIFIED: `/run` created a real 114KB .sql on disk; `/list` returns it with `fileExists:true`.
- Old fake backup routes (configs/restore-points/dr-plans/health) LEFT in backend (harmless, unused by new UI).

**NEXT ACTION — frontend:** Replace `src/components/dashboard/BackupManager.tsx` (currently ~700 lines of fake 4-tab UI: Backups/Configurations/Restore/Disaster Recovery) with a NEW simplified single-panel component. A ready-built version exists (see below). It uses only existing UI comps (alert, button, card, label, **switch** — confirmed present). Design: "Back up now" button, due-reminder alert, weekly-reminder Switch toggle, list of real backups (date/size/status/download). Uses only the 4 new endpoints above. Download via fetch→blob (needs Authorization header). After swapping: `npm run build` (frontend), hard-refresh.

(The new BackupManager.tsx content was generated in-session; regenerate it matching the endpoints above, or ask for it again.)

---

## ❌ REMAINING WORK (after Batch G frontend)

### FINAL — Full data wipe (LAST)
- Purge ALL data except the 2 real admins (`par@`, `pacb@`) + any test accounts made for final testing.
- Also removes demo `admin@example.com`, `member@example.com`, mock members (John Doe/Jane Smith), test payments, test subscriptions, the pending test payments created during tier-enforcement testing.
- Tables to clear: user (except admins), registrationapplication, payment, subscription, document, auditlog, backup, backupconfig (except keep "Manual Backups"?), restorepoint, disasterrecoveryplan, announcement/announcementrecipient, membershipconfig (keep? it holds tier pricing — DON'T wipe pricing).
- **Destructive** — full DB backup first (use the new "Back up now" or the mysqldump command), confirmation gate.
- CAUTION: keep `systemconfig` (cert signatories + backup settings) and `membershipconfig` (tier pricing).

### Original checklist — not yet started
- Associate membership (category, fee = 50% of tier, registration flow, admin filter).
- Admin subscription management (edit expiry, change tiers via modal + required reason field, expiring-in-30-days widget).
- Email system (SMTP/Gmail): registration/KYC/approval/rejection/receipt/reset/renewal.
- Password recovery (forgot/reset, secure tokens).
- Renewal reminders (in-app + email 30/7/1 days + after expiry).
- Certificate PDF generation (real PDF after activation).
- PrimePay production credentials (test creds until issued; no code change needed).
- Pre-handover ops: automated backups (reminder done; true cron optional), monitoring, test emails, verify PrimePay prod creds, full backup.

---

## 🔑 KNOWN OPEN ISSUE (deferred, high impact)
**Logout-on-refresh** — server PROVEN clean (login 200; `/me` 200 WITH Authorization header direct + via nginx; nginx forwards it; shipped bundle sends it). Bug is client-side runtime only. Needs ONE browser check: DevTools → Network → refresh → click `me` request → is `Authorization: Bearer eyJ...` present or `Bearer null`/absent? Likely browser cache (old bundle) or token-read timing on mount. 2-min diagnosis, NOT done.

## 📌 Loose ends
- Logo PNGs → `public/` (airtel/zamtel/mtn).
- Rotate admin passwords before handover.
- Member-number generation has a theoretical same-millisecond dup risk; `@unique` catches it (throws). Fine for MISA volume.
- After the data wipe, first activated member gets `MZ-2026-0001`.

## 🧭 NEXT ACTION
Finish Batch G frontend: overwrite `src/components/dashboard/BackupManager.tsx` with the new simplified panel (4 new endpoints), `npm run build`, verify Backup & DR tab shows real backups + "Back up now" works. THEN: final data wipe (keep admins + systemconfig + membershipconfig pricing). THEN update handoff doc before testing.
