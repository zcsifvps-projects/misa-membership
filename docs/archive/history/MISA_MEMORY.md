# MISA Membership Platform — Session Memory & Handoff

**Last updated:** July 3, 2026 (mid-session checkpoint)
**Server:** `srv422003` — `root@185.230.64.131`
**App path:** `/home/misamembership/htdocs/misamembership.online`
**Stack:** React/Vite/TS frontend (`src/`, served by nginx from `dist/`) + Node/Express/Prisma/**MySQL** backend (`server/src/server.ts` → `server/dist/server.js`)
**PM2 process:** `misa-server` (id 0) — **runs on port 3002** (nginx proxies `/api` + `/uploads` here)
**DB:** MySQL `misamdb` at `127.0.0.1:3306`, user `misam`
**DB backup taken this session:** `/home/misamembership/db-backups/misamdb_20260703_105103.sql` (112K)

---

## ⚙️ WORKING CONVENTIONS (critical — learned the hard way)

- **Two separate builds.** Frontend: `cd <app> && npm run build` (no PM2 restart; nginx serves dist/ statically; hard-refresh browser). Backend: `cd <app>/server && npm run build && pm2 restart misa-server`.
- **Edit with Python3 heredocs, NOT sed** (bash `!` history-expansion breaks the shell). Also avoid `!` in echo/grep strings.
- **For code edits: locate by UNIQUE CONTENT, walk to boundaries, replace found indices.** Exact-string multi-line anchors FAIL repeatedly due to invisible whitespace / blank lines. Hardcoded line numbers also drift. The reliable pattern: find a unique marker line, scan up/down for the block's open/close, replace that slice. Always `assert` boundaries before writing (Python writes only at the end, so a failed assert = zero changes = safe).
- **JSX inserts must respect single-root rules.** Adding a sibling inside a ternary branch or conditional needs a fragment `<>...</>` wrapper, or it breaks the build (`Expected ")" but found ...`).
- **Always grep-verify a change landed in BOTH source AND dist before concluding it works.** PM2 runs dist/; source edit without rebuild = no effect.
- **After pm2 restart, wait ~2s before curl-testing** (server needs a moment to accept connections; premature curl returns empty → JSON parse errors).
- **Run one-off TS scripts with** `node -r ts-node/register src/script.ts` (the `.bin/ts-node` has a permission issue; `npx ts-node` fails).
- **DB schema changes:** this project uses `npx prisma db push` (not migrate). `db push` prompts a data-loss warning when adding a `@unique` column — safe to answer `y` for a NEW nullable column (existing rows are NULL; MySQL allows multiple NULLs in unique). Take a mysqldump backup first (see command below).
- **My local zip is STALE** — all edits are on the server, not in my copy. Every fix: grep the server first, write against real text.

### DB backup command (also basis for Batch G)
```bash
cd /home/misamembership/htdocs/misamembership.online/server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
BACKUP="/home/misamembership/db-backups/misamdb_$(date +%Y%m%d_%H%M%S).sql"
mysqldump -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > "$BACKUP"
unset DBPASS
```

---

## ✅ COMPLETED THIS SESSION

### Security & integrity
- **JWT fallback secret** → fails loud (`process.exit(1)`) if `JWT_SECRET` missing (was silently using a known default).
- **Membership-config write routes** (`PUT/POST/DELETE /api/membership-config`) → `requireAdmin` (had inline role checks; added middleware defense-in-depth).
- **Rate-limiter `X-Forwarded-For` crash** fixed via `app.set('trust proxy', 1)`. Login/payment rate limiting now works through nginx.
- **Card `/return` self-activation vulnerability CLOSED** — was trusting `?status=SUCCESSFUL` from URL; now verifies real status server-side via `fetchCollectionStatus` before activating.
- **Tier eligibility enforced server-side** (`assertTierAllowedForUser`, ~line 584) — individuals can only pay EXACTLY their assigned tier. Verified: gold member → silver payment = HTTP 403; gold payment = OK. Covers all payment endpoints.
- **Upload hardened** — multer `fileFilter` enforces PDF/PNG/JPEG only + 10MB, clean 400 errors. Frontend note "Accepted: PDF, PNG, JPEG · Max 10MB". Verified: .txt → 400.

### Payments / UI
- **Card payments removed from UI** (Mobile Money only). Button = "Pay with Mobile Money". Card state/handler commented out.
- **Payment channels card** → Airtel / Zamtel / MTN tiles (logo fallback badges). **TODO: add `airtel.png`, `zamtel.png`, `mtn.png` to `public/`.**
- **Members see ONLY their assigned tier** after approval (`memberTiers` filtered to `user.membershipTier`; Available Plans gated on `isApproved`). Draft/pending see status alerts, no plans.

### Analytics / audit
- **Recent Activity feed** shows only `completed` + `failed` payments (pending/abandoned no longer shown as completed).
- **Audit Logs fixed** — `auditService.ts` was missing Authorization header → now works.
- **Audit logout "Unknown"** → looks up real name from DB.
- **Audit IP + user-agent** captured on login/logout/submit/payment-initiate/approval (works via trust-proxy; verified real IP through nginx).

### Backup & admin
- **Backup & DR fixed** — `backupService.ts` missing Authorization header → now works (backend real). NOTE: shows seeded/config data; real backup engine still TO BUILD (Batch G).
- **Permissions + Monitoring sections fully removed** (files + nav + Dashboard cases; no backend routes existed).
- **2 admin accounts seeded** (bcrypt, matches login):
  - `par@misazambia.org.uk` / `<redacted>` — Micheal Njovu
  - `pacb@misazambia.org.uk` / `<redacted>` — Clare Tembo
  - **ROTATE before real handover** (typed in plaintext during setup).
- **Admin `membershipTier` = "admin"** (was gold).

### Batch D — Member number MZ-YYYY-NNNN ✅ COMPLETE
- Schema: `memberNumber String? @unique` added to `user` model; `db push` applied (column `varchar(191) NULL UNI` confirmed in DB).
- Generation: in `activateSubscription` (server.ts ~748) — assigns `MZ-{year}-{0001...}` on first activation, idempotent (reuses existing).
- API: `memberNumber` in `/me` select (line 290), register select (135), login response (230); in `src/types/index.ts` User interfaces (lines 73, 165).
- Display: certificate (`Dashboard.tsx` 231 → `user.memberNumber || 'Pending Assignment'`); Overview "My Membership" card shows Member ID + "Use as your payment reference" note.
- Existing members show "Pending activation" until they subscribe (correct — assigned at activation).

### Confirmed already-correct (docs were STALE — verify before "fixing")
- **Student → student tier**: already works (Register maps `accountType:'student'` → `membershipTier:'student'`; approval preserves it). NOT a bug in current code.
- **Payment activation gating**: only activates on confirmed `completed` payment; callbacks verify PrimePay creds; idempotency via `!subscriptionId`.
- **`/api/stats` revenue**: already filtered to completed-only.

---

## ⏳ IN PROGRESS — Batch C (Overview state banners) — HALF DONE

**File:** `src/components/dashboard/OverviewTab.tsx`

**DONE:** State vars added (lines 40-44): `isDraftMember`, `isPendingReviewMember`, `isApprovedMember`, `isActiveMember`, `isExpiredMember`.

**NOT DONE — NEXT ACTION:** Insert 5 context banners at the TOP of the member (non-admin) view.
- Member branch opens at **line 122** (`) : (`) → grid `<div className="grid grid-cols-1 md:grid-cols-2 gap-6">` at line 123.
- Member branch/ternary CLOSES at **line 291** (`);` after two closing `</div>` at 289-290).
- Plan: wrap the member branch in a fragment `<>`, insert banners above the grid, close `</>` before the ternary `)`.
- Banners (each `{condition && (<Card>...)}`):
  - `isDraftMember` → blue "Complete your application" + button `onClick={() => setActiveTab('kyc')}`
  - `isPendingReviewMember` → amber "Application under review"
  - `isApprovedMember && !isActiveMember` → green "Approved! Activate" + button `setActiveTab('subscription')`
  - `isActiveMember` → blue "Active Member — {user.memberNumber || 'MISA Member'}" + button `setActiveTab('certificate')`
  - `isExpiredMember` → red "Membership Expired, renew" + button `setActiveTab('subscription')`
- `setActiveTab` IS available as prop. `currentSubscription` is NOT a prop here — active banner should NOT reference an expiry date (or thread the prop through Dashboard.tsx if wanted).
- **CAUTION:** fragment wrap needs both open (after line 122) and close (before line 291) — confirm both boundaries with `cat -A` before editing.

---

## ❌ REMAINING WORK (in order)

### Batch E — Certificate (FIX 3 + FIX 4)
- Remove always-on award rosette (`MembershipCertificate.tsx` ~73 — fires `onError` on empty `src`), add blue seal.
- Admin-configurable signatories: new `SystemConfig` table, seed defaults (Austin Kayanda / Dyson Goma currently hardcoded), `GET/PUT /api/config/certificate`, admin Settings tab editor.

### Batch F — Responsive / layout polish (all low-risk CSS, batch together)
- FIX 5: sidebar breakpoint `md:` → `lg:` (Sidebar.tsx + Dashboard.tsx hamburger/overlay).
- FIX 6: main padding `p-4 md:p-8` → `px-4 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-8`.
- FIX 7: certificate mobile scaling — replace `transform: scale()` + negative margins with `width: min(280mm, 94vw)` + clamp padding.
- FIX 10: consolidate `getStatusBadge`/`getTierBadge` into `src/lib/badges.tsx`.
- Audit log visual bugs (bug report §1): "info" badge clipped ("infc"), sticky header overlaps scrolled content, skeleton loader over live content, cramped 2-col layout on mobile.
- Backup tab bar overflow on mobile ("Disaster Recovery" cut off).

### Batch G — Real backup engine (DECIDED: build real backups)
- Replace fake backup UI (hardcoded 500MB/30min, past next-run dates, dup timestamps — bug §3/§4/§5) with real `mysqldump` of all data.
- Simpler UI: "Back up now" button, list real backups (real size/timestamp), download.
- Provides pre-wipe snapshot for final cleanup.

### FINAL — Full data wipe (LAST)
- Purge ALL data except the 2 real admins (`par@`, `pacb@`) + test accounts created for final testing.
- Also removes demo `admin@example.com`, `member@example.com`, mock members, test payments.
- Destructive — full DB backup first (Batch G), confirmation gate.

### Original checklist — not yet started
- **Associate membership** (new category, fee = 50% of tier, registration flow, admin filtering).
- **Admin subscription management** (edit expiry, change tiers via modal + required reason field, expiring-in-30-days widget).
- **Email system (SMTP/Gmail)** — registration/KYC/approval/rejection/receipt/reset/renewal.
- **Password recovery** — forgot/reset, secure tokens.
- **Renewal reminders** — in-app + email at 30/7/1 days + after expiry.
- **Certificate PDF generation** — real PDF after activation.
- **PrimePay production credentials** — test creds until issued (no code change needed).
- **Pre-handover ops** — automated backups (Batch G), monitoring, test emails, verify PrimePay prod creds, full backup.

---

## 🔑 KNOWN OPEN ISSUE (deferred, high impact)
**Logout-on-refresh** — server side PROVEN clean (login 200, `/me` 200 with Authorization header, nginx forwards it, shipped bundle sends it). Bug is client-side runtime only. Needs ONE browser check: DevTools → Network → refresh → click `me` request → is `Authorization: Bearer eyJ...` present or `Bearer null`/absent? Likely browser cache serving old bundle or token-read timing on mount. 2-min diagnosis, NOT yet done.

## 📌 Loose ends
- Logo PNGs → `public/` (airtel/zamtel/mtn).
- Rotate admin passwords before handover.
- Member-number race condition: count-based generation has a theoretical dup risk at identical-millisecond activations; `@unique` constraint catches it (throws). Fine for MISA volume; note if scaling.

## 🧭 NEXT ACTION
Finish Batch C: insert the 5 banners into OverviewTab member branch (line 122 open / 291 close), fragment-wrapped. Then Batch E → F → G → final wipe. **Update handoff doc before testing.**
