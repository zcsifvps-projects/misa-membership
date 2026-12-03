# MISA Zambia Membership Platform — Handoff v7 (IN PROGRESS)

**Live system:** misamembership.online
**Stack:** React/Vite/TypeScript frontend + Node/Express/Prisma/MySQL backend
**Server access:** user runs commands via SSH and pastes output — Claude has no direct access. Always give copy-pasteable bash/SQL, wait for pasted output, then act.
**Two admins:** Micheal Njobvu (par@misazambia.org.uk), Clare Tembo (pacb@misazambia.org.uk)
**DB credentials:** NOT root/misamembership as earlier docs assumed — actual DB user is `misam`, database name `misamdb`, password pulled from `server/.env`'s `DATABASE_URL`. Pattern to extract:
```bash
cd /home/misamembership/htdocs/misamembership.online/server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
mysql -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb -e "..."
unset DBPASS
```
**Backups:**
- `~/pre-wizard-backup-20260902/` (src, server-src, DB dump) — from v6 session
- `~/pre-v7-fix-backup-20260908/` (src, server-src, package.json, misamdb.sql) — from this session, taken before any v7 changes

## Working conventions
- **LIVE production system with real members and real payments.** Always back up (full `cp -r src`, `cp -r server/src`, `mysqldump --no-tablespaces`) before schema/code changes. Never destructive SQL without confirmation.
- User pastes terminal output after each command — build next command based on actual output, don't assume.
- Prefer surgical python3 edits (`assert count==1` patterns) over whole-file rewrites for large files (server.ts, memberService.ts). For files rewritten heavily (MemberList.tsx, MembershipCertificate.tsx), full-file replacement was used instead — pasted via `nano` since the user has no `scp`/file-transfer path, only an SSH paste terminal.
- Backend changes: `npm run build` (inside `server/`) then `pm2 restart misa-server` (restart required).
- Frontend changes: `npm install` (if new deps added) then `npm run build` (from project root) — deploys immediately, no restart needed.
- Python find-and-replace "anchor found 0x" = whitespace mismatch — `cat -A` or `sed -n` to inspect before retrying.
- No git repo on server. Backups are manual file copies.
- Database has mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_0900_ai_ci`) — use hardcoded strings in SQL, avoid `SET @var` patterns.

## Completed — previous sessions (v6 and earlier)
See MISA_HANDOFF_v6.md for full detail. Summary: registration wizard (3-step), set-password flow for admin-added members, email system overhaul (Brevo), tier-key typo (`institution`→`institutional`) cleanup.

## This session (v7, Sep 8 2026) — bugs found + fixes written, DEPLOYMENT IN PROGRESS

### Bugs diagnosed (via code review + pm2 logs + browser console)
1. **Tier/category change silently failing.** `assertTierAllowedForUser()` in server.ts only checked the *target member's* role/category, never whether the *acting admin* was the one making the change — so admin overrides (e.g. institutional→gold, individual→student) were rejected by the same restrictions meant to stop members self-selecting tiers. Frontend also showed a **false-success toast** regardless of the outcome, because `memberService.createSubscription()` swallowed all errors and returned `null` silently.
2. **Membership Validity (Expiry) field always blank on reopen.** `GET /api/members` and `GET /api/members/:id` never included subscription data in their response at all — the frontend had nothing to display. The write path (`PATCH /api/subscriptions/:userId/validity`) worked fine, which is why it showed correctly on the certificate.
3. **Member's own dashboard gets 403 on `/api/payments`.** That route was `requireAdmin`-only, but the member dashboard calls it to show the logged-in user's own payment history. Always failed for non-admins.
4. **Certificate cut off on mobile "Print/Save as PDF".** Certificate relies on `@page { size: 297mm 210mm }` for landscape — desktop Chrome/Edge honor it, but mobile Chrome does not reliably, defaulting to portrait Letter and cropping the certificate.
5. *(Noted, not fixed — low priority)* PM2 error log noise: repeated `P2002` unique-constraint stack traces from `POST /api/members` when admins re-submit a duplicate email via Add Member. Already handled gracefully (409 to frontend) but still logs a full stack trace — cosmetic only.
6. *(Fixed as part of #1)* Tier/Category/Associate/Validity controls in the admin Member Detail view were live-editable outside the "Edit Profile" toggle — inconsistent with the rest of the form. Per user request, consolidated ALL of Tier + Category + Associate + Validity into the same "Edit Profile" → "Save Changes" flow as the rest of the profile fields.

### Fixes written (backend: server.ts, memberService.ts, types/index.ts, package.json)
- `assertTierAllowedForUser(userId, tier, actingAsAdmin=false)` — new 3rd param bypasses member-only restrictions when `actingAsAdmin` is true.
- `POST /api/subscriptions` — detects `isAdminOverride = actor.role==='admin' && actor.id !== userId`; passes it into `assertTierAllowedForUser`; skips the "active subscription conflict" 409 check when it's an admin override; accepts optional `category` in the body and persists `membershipCategory` alongside `membershipTier` when admin-overridden.
- `GET /api/members` and `GET /api/members/:id` — now `include` each user's most-recent active `subscription`, exposed to the frontend as `currentValidUntil`.
- `GET /api/payments` — changed from `requireAdmin` to `authenticateToken`; non-admins may only fetch `userId === their own id`, otherwise still 403.
- `memberService.createSubscription()` — no longer catches/swallows errors (was `Promise<Subscription | null>`, returning `null` silently on failure); now `Promise<Subscription>` that throws, so callers can show a real error. Also accepts an optional `category` field.
- `types/index.ts` — added `currentValidUntil?: string | null` to the `User` interface.
- `package.json` — added `html2canvas: ^1.4.1` and `jspdf: ^2.5.2` (needed for the certificate fix below).

### Fixes written (frontend: MemberList.tsx, MembershipCertificate.tsx — full rewrites)
- **MemberList.tsx**: `editForm` now includes `membershipTier`, `membershipCategory`, `isAssociate`, `validityDate`, `validityReason` alongside the existing profile fields. Tier/Category are now `<Select>` dropdowns, Associate is a toggle button, Validity is date+reason inputs — all gated behind `isEditing`, all read-only badges/text when not editing. `handleSave()` now does profile update → tier/category change (if changed) → associate change (if changed) → validity change (if a date was entered), collects errors from each step, and shows ONE toast summarizing success or listing what failed (no more false positives).
- **MembershipCertificate.tsx**: Print button now checks `window.matchMedia('(max-width: 820px)')`. Desktop still calls `window.print()` unchanged (was already working). Mobile/narrow viewports instead render the certificate to a canvas via `html2canvas` (with the CSS scale-down transform temporarily removed so it captures at true 297mm×210mm) and builds a landscape A4 PDF with `jsPDF`, then triggers a direct download — bypassing the OS print dialog entirely, which is what was causing the mobile cropping.

### Verification done (in the assistant's own sandbox, not on the live server)
- Ran the python3 patch script (`apply_backend_fixes.py`) against a **fresh, untouched copy** of the originally-uploaded project zip — all 9 patches applied cleanly with `assert count==1`, and the resulting files matched the hand-reviewed working copy byte-for-byte.
- Could NOT run `npm install` / `npm run build` / TypeScript compile in the sandbox (no network access to install node_modules) — so the actual build has only been sanity-checked by manual code review, not a real compiler. **This still needs to happen for real on the server as part of deployment (see below).**

## Deployment status — WHERE WE LEFT OFF

Done so far (in this exact order, on the live server):
1. ✅ Backup taken: `~/pre-v7-fix-backup-20260908/` (src/, server-src/, package.json, misamdb.sql — verified via `CREATE TABLE`/`INSERT INTO` counts + clean `-- Dump completed on` tail).
2. ✅ `apply_backend_fixes.py` (surgical patch script) run successfully — all 9 `[OK]` patches applied to `server/src/server.ts`, `src/services/memberService.ts`, `src/types/index.ts`, `package.json`.
3. ✅ `src/components/MemberList.tsx` fully replaced via `nano` (deleted + repasted). Verified: 715 lines, `grep -c "currentValidUntil"` = 4.
4. ⏳ **NEXT STEP: `src/components/MembershipCertificate.tsx` still needs to be replaced via `nano`** the same way MemberList.tsx was — full file content needs to be pasted in the next message (it's ~201 lines, was already prepared and download-linked in this chat but not yet pasted into nano).

Remaining steps after that:
5. `npm install` from project root (`/home/misamembership/htdocs/misamembership.online`) — needed for the new `html2canvas` + `jspdf` deps.
6. `npm run build` from project root — builds the frontend (deploys immediately, no restart needed).
7. `cd server && npm run build` — builds the backend TypeScript.
8. `pm2 restart misa-server` — required for backend changes to take effect.
9. **Smoke test everything before declaring done:**
   - Admin: open a member (e.g. "Test Harris", `harris.shikapande@gmail.com`), click Edit Profile, change Tier from student→bronze (or similar) AND Category from individual→institutional in the same edit session, Save Changes — confirm both actually persist after a page refresh (not just a toast).
   - Same member: set a Membership Validity date + reason, save, refresh, reopen the member — confirm the date now displays (this was previously always blank).
   - Log in as that member (not admin) — check browser console for the `/api/payments` 403 — should be gone now, payments should load (even if empty array).
   - On a real mobile device (or Chrome DevTools mobile emulation), open a member's certificate and tap "Print / PDF" — should now download a clean, uncropped landscape PDF instead of the cropped/portrait result from before.
   - Re-check `pm2 logs misa-server --lines 50 --nostream` after the smoke test for any new errors introduced by the changes.

## Reference (carried over from v6)
- **Zambia locations:** 10 provinces / 116 districts in `src/constants/zambia.ts`.
- **Membership tiers:** bronze/silver/gold/student/institutional/associate — DB-driven via `membershipconfig` table.
- **PrimePay integration:** mobile money + card flows, `primePayIntegration.ts` module — ask user if they still have the separate integration guide from an earlier session.
- **Server:** PM2-managed Node process `misa-server` on port 3002. Logs: `pm2 logs misa-server` or `/root/.pm2/logs/misa-server-*.log`.
- **SMTP:** Brevo credentials in `server/.env`.

## Open items carried over from v6 (still not addressed)
1. Email not reaching misazambia.org.uk (suspected M365 Safe Links / security scanner intercepting).
2. 85 draft members from the pre-wizard registration flow — auto-resume at wizard Step 2 on next login, no action needed, but a bulk re-invite email campaign was suggested.
3. No git repository on server.
4. Database collation mismatch (`utf8mb4_unicode_ci` vs `utf8mb4_0900_ai_ci`).
5. Frontend bundle size (866KB, over Vite's 500KB warning threshold) — will grow slightly more now with html2canvas + jsPDF added; consider code-splitting if load time becomes a concern.
6. PM2 log noise from expected/handled P2002 duplicate-email errors on Add Member (cosmetic only).
