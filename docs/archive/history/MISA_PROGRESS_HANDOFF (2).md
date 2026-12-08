# MISA Zambia Membership Platform — Progress Handoff

**Last updated:** July 2, 2026
**Server:** `srv422003` — `root@185.230.64.131`
**App path:** `/home/misamembership/htdocs/misamembership.online`
**Frontend:** React/Vite/TypeScript (`src/`)
**Backend:** Node/Express/Prisma/MySQL (`server/src/server.ts`)
**Process manager:** PM2, process name `misa-server` (id 0)
**No git repo** — this is a live directory, edits are made directly via `sed`/`str_replace` on the server, then rebuilt with `npm run build` and restarted with `pm2 restart misa-server`.

## Standard deploy loop
```bash
cd /home/misamembership/htdocs/misamembership.online
npm run build
pm2 restart misa-server
```

---

## ✅ Fixed this session

1. **Available Plans hidden pre-KYC-approval** — `SubscriptionTab.tsx` had `{isApproved && (<Card>...Available Plans...)}` around the entire pricing/plans card, so users with pending KYC never saw membership prices. Changed `isApproved` → `true` so it always renders. Payment buttons already had their own independent logic (`showPaymentButtons`) unrelated to KYC approval, so no other changes were needed — they work as before.

2. **KYC submission missing auth token ("Access token required" error)** — `KycApplicationForm.tsx` had 3 `fetch()` calls (`/api/applications`, `/api/documents/upload`, `/api/members/:id`) with no `Authorization` header. Added `'Authorization': \`Bearer \${localStorage.getItem('authToken')}\`` to all three, matching the pattern already used in `memberService.ts`'s `fetchJson()` helper.

3. **Mobile horizontal overflow / page shifted sideways** — Root cause: `Dashboard.tsx` line ~284 had `<div className="flex-1 overflow-auto">` which allowed horizontal scroll independent of `body`. Changed to `overflow-y-auto overflow-x-hidden`. Also added global `overflow-x: hidden` on `html, body, #root` in `globals.css` as a second layer of protection.

4. **Non-wrapping headers/tabs causing overflow across ~15 admin components** — Two recurring bad patterns found and batch-fixed via `sed` across all affected files:
   - `<div className="flex items-center justify-between">` → added `flex-wrap` + `gap-3`
   - `<div className="flex justify-between items-center">` (reversed word order, separate grep needed) → same fix
   - `<TabsList>` → added `className="w-full overflow-x-auto flex-nowrap justify-start"`
   - Added `min-w-0` to outer `<div className="space-y-6">` wrappers

   Files touched: `RegistrationApproval.tsx`, `MemberList.tsx`, `MemberRegistration.tsx`, `MemberManagement.tsx`, `PermissionsManager.tsx`, `SystemMonitor.tsx`, `AuditLogViewer.tsx`, `MemberProfile.tsx`, `BackupManager.tsx`, `SubscriptionTab.tsx`, `OverviewTab.tsx`, `AnnouncementsTab.tsx`, `NotificationsTab.tsx`, `Index.tsx`

5. **Permissions Management role-button row overflow** — `PermissionsManager.tsx` line ~120, `<div className="flex gap-2">` role selector buttons (Admin/Member/Guest) had no scroll/wrap. Fixed with `overflow-x-auto pb-1` on container + `shrink-0 whitespace-nowrap` on buttons.

6. **Announcements header cut off** — `AnnouncementsTab.tsx` used `max-w-6xl mx-auto` wrapper (missed by earlier batch grep) and `flex justify-between items-center` header without wrap. Fixed both.

## ✅ Confirmed already correct (no fix needed)
- `OverviewTab.tsx` — fully audited line-by-line (282 lines), zero mock/fake data, all stats/members/announcements pulled live from props/services
- Membership tier pricing in `SubscriptionTab.tsx` `DEFAULT_TIERS` already matches official fees exactly: Student K100, Bronze K200, Silver K300, Gold K500, Institutional K2,000

---

## ⚠️ Known issue, deferred (not yet fixed)

**Users get logged out on every page refresh.**
- `AuthContext.tsx` `useEffect` on mount checks `localStorage.getItem('authToken')`, calls `validateToken()` → `GET /api/auth/me` with `Authorization: Bearer <token>`. If response isn't `ok`, token is removed and user is logged out.
- Ruled out: JWT secret mismatch on PM2 restart — `.env` has a stable `JWT_SECRET`, and `dotenv.config()` loads correctly (confirmed `pm2 env 0` showing nothing is a red herring — PM2 only shows vars passed at spawn time, not ones loaded later by dotenv inside the app).
- `pm2 logs misa-server` showed **no errors** when refreshing, suggesting the request may not be reaching the endpoint as expected, or failing silently.
- **Also flagged along the way:** `server.ts` line 22 has `const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';` — a hardcoded fallback secret. Even though `.env` currently provides a real value, this fallback is a security risk if `.env` ever fails to load. Should eventually be changed to throw/crash on startup if `JWT_SECRET` is missing, rather than silently using a known default.
- **Next step to diagnose:** was about to test via curl — login to get a real token, then immediately hit `/api/auth/me` with it to see the raw response/status code, bypassing the browser entirely. Command prepared but not yet run:
  ```bash
  curl -s -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d '{"email":"YOUR_EMAIL","password":"YOUR_PASSWORD"}'
  ```
  (Confirm actual port first: `grep -n "app.listen" server/src/server.ts`)

---

## ❌ Not yet started — full checklist, in recommended order

1. **Security hardening**
   - Protect all API routes with authentication (spot-check needed beyond the KYC fix — there may be other fetch calls missing auth headers, same bug pattern)
   - Restrict admin-only functions by role
   - Fix hardcoded JWT fallback secret (see above)
   - Rate limiting on login and payment endpoints (there's a `rateLimit` import already at top of `server.ts` — check if it's actually applied to the right routes)

2. ~~**Fake data audit — backend**~~ ✅ **CONFIRMED CLEAN (this session)**
   - Checked `/api/stats` (line 1233), `/api/analytics/recent-activity` (line 1342), `/api/audit/summary` (line 2608) — all use real Prisma aggregation queries (groupBy, findMany, count). No churn rate, no `Math.random()`, no `mockData`/`MOCK_`/`dummy` patterns found anywhere in `server.ts` (2683 lines). Likely already fixed in an earlier session before this conversation started. `seed.ts` has demo data but that's expected/normal for a seed script (only runs manually, not at runtime) — not flagged as an issue.

2b. ~~**CRITICAL — Wrong membership fees + payment tampering vulnerability**~~ ✅ **FIXED (this session)**
   - `server/src/membershipFees.ts` had **wrong fee values** — Bronze was 50,000 instead of 200, Silver 100,000 instead of 300, Gold 150,000 instead of 500, Student 25,000 instead of 100, Institutional 500,000 instead of 2,000 (all ~250x too high). This is the server-side "single source of truth" used by the card payment endpoint (`/api/payments/card/initiate` area, ~line 1837) which sends `tierFee.annualFee` directly to PrimePay — meaning every card payment was charging users 250x the correct amount. **Fixed:** corrected all 5 `annualFee` values in `membershipFees.ts` to match official fees.
   - **Separately, the mobile money endpoint** (`POST /api/payments/mobile-money/initiate`, line ~1662) had a worse bug: it accepted the `amount` field directly from the client request body with **zero server-side validation** against `MEMBERSHIP_FEES` — a malicious user could submit any amount (e.g. `1`) for any tier and the server would forward it to PrimePay as-is. **Fixed:** added server-side validation right after the `assertTierAllowedForUser` check — looks up `MEMBERSHIP_FEES[tier.toLowerCase()]` and rejects the request with a 400 error if `amount` doesn't match `expectedFee.annualFee` exactly.
   - Backend was rebuilt (`cd server && npm run build` — this runs `tsc`, separate from the frontend's `npm run build`/vite) and `pm2 restart misa-server` was run. **Not yet tested live** — should verify a test payment (mobile money and card, if possible) goes through at the correct amount now.
   - **Important workflow note discovered:** the backend has its OWN build step separate from the frontend. Frontend: `cd /home/misamembership/htdocs/misamembership.online && npm run build` (vite). Backend: `cd /home/misamembership/htdocs/misamembership.online/server && npm run build` (tsc, compiles `src/` → `dist/server.js`, which is what PM2 actually runs). Both need rebuilding + `pm2 restart misa-server` when backend files change; only the frontend rebuild is needed for `src/` (React) changes.

3. **Student membership** — currently registers as Bronze tier instead of Student. Need: student option in registration/KYC, institution endorsement upload, student-specific KYC fields, automatic Student tier assignment, admin visibility of student applications.

4. **Associate membership** — not implemented. New category, fee = 50% of selected tier, registration flow, payment validation, admin filtering.

5. **Admin subscription management** — edit expiry dates, change tiers, override validity periods, view members expiring within 30 days, expiring-memberships dashboard widget.

6. **Email system (SMTP/Gmail)** — registration confirmation, KYC confirmation, approval/rejection notices, payment receipts, password reset, renewal reminders.

7. **Password recovery** — forgot password, reset password, secure reset tokens.

8. **Renewal reminders** — in-app notifications + email at 30/7/1 days before expiry and after expiry, "Renew Now" option.

9. **Certificate generation** — real PDF membership certificates auto-generated after payment/activation.

10. **PrimePay production credentials** — currently on test credentials, no code changes needed until production creds are issued.

11. **Pre-handover ops tasks** — automated backups, monitoring, test all email notifications, verify production PrimePay creds, full backup.

---

## Useful reference info
- Backend auth middleware: `server/src/server.ts` line ~48, `authenticateToken` function
- Token storage key: `localStorage.getItem('authToken')` (frontend convention, used everywhere)
- Frontend auth header pattern (the "correct" way, used in `memberService.ts`):
  ```ts
  const token = localStorage.getItem('authToken');
  headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }
  ```
- `memberService.ts` has a `fetchJson()` helper that auto-attaches the token and handles 401 (redirects to `/login`, clears storage) — any raw `fetch()` calls elsewhere in the codebase that don't go through this helper are a likely source of the same "Access token required" bug seen in KYC form. Worth grepping for other raw `fetch(` calls missing auth headers as part of the security hardening pass.
