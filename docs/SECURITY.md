# MISA Zambia membership platform: security audit (Step 13)

**Stack found (not assumed):** React + Vite SPA, Node/Express 4 API, Prisma on MySQL, JWT sessions kept in the
browser's localStorage, bcrypt passwords, multer uploads on local disk, PrimePay mobile money, Brevo SMTP,
nginx + pm2 on a VPS. No Supabase, no row-level security: access control lives in the Express routes, so every
route was traced by hand (about 95 routes).

**How each fix was checked.** "Static" = `backend/tests/security.test.mjs` part 1 reads the code and passes (14/14
here). "Live" = part 2 needs the running server and a database, which the audit environment did not have, so
those 13 checks are written but **were not run**. Run them once on your machine before trusting this report.

## Findings, by severity

| # | Sev | Problem found | Fix | Status |
|---|-----|---------------|-----|--------|
| 1 | Critical | `POST /api/members` needed only a login and accepted a `role` field: any member could create an admin (then use the invite email to set its password) or mint free memberships | admin-only, `role` removed from allowed fields | Fixed in code. Static test passes (and fails when the bug is put back) |
| 2 | Critical | Public sign-up accepted `role` from the request (`{"role":"admin"}`) | server forces `member`; tier derived from category (fixed in step 8) | Fixed. Static test passes. Live test pending |
| 3 | Critical | Payment callbacks compared credentials with `!==`; with the two env vars empty, empty strings passed, so a member could mark their own payment completed | fail closed when not configured, constant-time compare, a "paid" claim is confirmed with PrimePay before activation, a completed payment cannot be changed by a replay | Fixed in code. Static test passes. Live test pending. **Needs a real PrimePay test payment** |
| 4 | High | `GET /api/subscriptions/current`, `/api/certificates/current`: any member could read (and trigger changes for) any member's records | members limited to their own id | Fixed in code. Live test pending |
| 5 | High | `GET /api/announcements` was public | sign-in required; members see only their own audience | Fixed in code. Live test pending |
| 6 | High | `DELETE /api/documents/:id`: any member could delete any document | owner or admin only | Fixed in code |
| 7 | High | Session token placed in URLs for document viewing (`?token=`): leaks into logs, history, Referer | single-document links that expire in 15 minutes; the `?token=` form is removed and tested for | Fixed in code. Live check: open a document as admin |
| 8 | High | CORS open to every website | only this site (`CORS_ORIGINS`, default `APP_BASE_URL`; localhost allowed in development only) | Fixed. Static test; live test pending |
| 9 | High | Uploads trusted the browser-declared type and embedded the original filename in the stored name; rejected uploads stayed on disk | first-bytes check (PDF/PNG/JPEG), generated filenames, rejected files deleted, upload rate limit | Fixed. Live test pending |
| 10 | High | Raw database/Prisma error text returned to the browser (63 places) | `publicError()` logs the detail server-side, generic message in production; JSON 404 and a last-resort handler (no stack traces) | Fixed. Static test passes |
| 11 | Medium | Role trusted from the token for up to 24h; deleted or demoted users stayed powerful; a password reset left old sessions alive | role read from the database on every request; `tokenValidAfter` ends sessions on reset/rotation; tokens carry issuer, audience, algorithm and live 12h | Fixed in code. **Needs `prisma db push`** |
| 12 | Medium | Reset/invite tokens stored in plain text | stored as SHA-256; lookup by hash | Fixed. Static test passes. Old unused links stop working |
| 13 | Medium | Audit log could be forged (actor taken from the request body) and wiped via the API (step 7) | actor from the verified token; delete route removed | Fixed |
| 14 | Medium | CSV exports ran cell text as formulas (`=HYPERLINK(...)` in a member name); audit CSV did not quote commas | formula-safe, properly quoted | Fixed in code |
| 15 | Medium | Emails inserted names/reasons/messages as raw HTML | escaped | Fixed in code |
| 16 | Medium | No security headers; no limits on forgot/reset/set-password or uploads; no general API limit | headers in the API and nginx (CSP, HSTS, nosniff, frame, referrer, permissions); limits added | Fixed. Headers verified only live/nginx |
| 17 | Low | Raw card numbers accepted by an unused route | off unless `ENABLE_CARD_PAYMENTS=true` (keeps the server out of PCI scope) | Fixed |
| 18 | Low | Backups readable by any local user; "Restore" returned success without restoring | modes 700/600; restore now says it is manual | Fixed |
| 19 | Low | Login timing differed for unknown emails; bcrypt cost 10 | equal-time dummy compare; cost 12 for new passwords | Fixed |
| 20 | Info | Hard-coded admin passwords in `seedAdmins.ts` and in old docs | removed (earlier steps) and re-checked | Fixed in code. **Treat both old passwords as burned: rotate** |

## "Don't expose the admin side online": what this means in practice
* **Every admin API route is enforced on the server** (`requireAdmin`, role read live from the database). A static
  test fails the build if a new route is added without protection; the live test hits every admin GET route
  with no token and with a member token.
* **Optional network lock:** set `ADMIN_ALLOWED_IPS="ip1,ip2"` in `backend/.env`. Admin sign-in and every admin
  request from any other address is refused. Leave empty if your admins have changing IP addresses (common on
  mobile networks); a VPN with a fixed address is the better route there.
* **The admin screens cannot be hidden by URL**: the site is one single-page app, so the admin screens are
  part of the same files as the member screens. They show no data without an admin login, but their code can be
  read. A separate admin site would need a different build and is an architectural decision I did not make.
* Admin pages are kept out of search engines in the SEO step (`noindex`, `robots.txt`).

## Not fixed: needs a decision or more work
1. **Session token still lives in localStorage.** Any XSS would expose it. Mitigations added: strict CSP (no inline
   scripts), 12h life, instant revocation. The real fix (HttpOnly cookies + CSRF protection) changes how login
   works for every user, so I did not do it without your approval.
2. **No email verification at sign-up and no CAPTCHA.** Anyone can create draft accounts with any address. Rate
   limits help. Verification would change the sign-up flow.
3. **No two-factor authentication for admins.** Strongly recommended for these two accounts.
4. **Dependencies not audited.** `npm audit` needs internet access; earlier runs reported 27 findings (3
   critical). Run `npm audit --omit=dev` in both folders and send me the output.
5. **Backups are plain SQL on the same server** (contain all personal data). Encrypt them and copy them off the
   server (see `docs/DEPLOYMENT.md`).
6. **Uploads are not virus-scanned** (type and content-type checked only).
7. **Account enumeration is accepted in two places** for usability: "email already registered" at sign-up and the
   "account set up by MISA, no password yet" message at login.
8. **In-memory counters** (invite and reminder cooldowns) reset when the server restarts. Rate limits likewise run
   per server process.

## Before going live: checklist
- [ ] `cd backend && npx prisma db push` (adds `tokenValidAfter`), then `npx tsc --noEmit` in `backend/` and `npm run typecheck` at the root
- [ ] `backend/.env` on the VPS: `NODE_ENV=production`, `CORS_ORIGINS=https://misamembership.online`, a **new**
      `JWT_SECRET` (`openssl rand -hex 32`), new DB password, new PrimePay and Brevo keys, PrimePay callback
      username/password **set** (callbacks are refused while they are empty), `chmod 600 backend/.env`
- [ ] Rotate both admin passwords: `cd backend && npm run set-admin-password -- <email>`
- [ ] Deploy the new `deploy/nginx.misamembership.online.conf`, run certbot, confirm HTTP redirects to HTTPS
- [ ] Check headers: `curl -sI https://misamembership.online | grep -iE "strict|content-security|x-frame|nosniff"`
- [ ] Run the live tests against a local copy: `cd backend && npm run test:security`
- [ ] Manual payments: one reported payment confirmed by finance, one marked "can't find it", one recorded directly by finance (see `docs/PAYMENTS.md`). If PrimePay is used: one real test payment and one failed one
- [ ] `git log --all -p -S'Misa#' | head` prints nothing; `git ls-files | grep -Ei "\.env|\.sql|uploads/"` prints nothing
- [ ] Decide on `ADMIN_ALLOWED_IPS`; each admin turns on two-factor (Settings); set `BACKUP_ENCRYPTION_KEY` and `BACKUP_PASSPHRASE`

---

## Update, 8 December 2026: items closed since the audit

| Item | Status |
|---|---|
| Announcement e-mails ignored the "agree to communications" box | Fixed: only members who agreed are e-mailed; the admin sees how many were sent and how many skipped. Everyone still sees the announcement in the dashboard |
| No e-mail verification at sign-up | Built, then removed at MISA's request (admins review every application anyway). Residual risk: a person can register with someone else's address; consider CAPTCHA if spam appears |
| No self-service data export or deletion | Added: `GET /api/me/export`, `DELETE /api/me` (password required, members only). Deletion removes personal details, applications, documents (files too) and announcement receipts; payment and subscription rows stay without personal details; audit entries are anonymised |
| No two-factor sign-in for admins | Added: TOTP (RFC 6238, checked against the official test vectors), encrypted secret, 8 single-use recovery codes, lock after 5 wrong codes, audit entries. **Not forced**: each admin must turn it on. `npm run reset-2fa -- <email>` clears it from the server |
| Backups were plain SQL | Optional AES-256-GCM encryption for in-app backups (`BACKUP_ENCRYPTION_KEY`) and AES-256 for the nightly script (`BACKUP_PASSPHRASE`). **Turn it on in production and keep the passphrase off the server** |
| Placeholder backup routes | Removed (they stored rows but never ran a backup or restore) |
| `npm audit` findings (backend) | 0: `uuid` replaced by Node's `crypto.randomUUID`, `nodemailer` upgraded, `qs` pinned. Frontend: `react-router` and `zod` remain (fixes are major upgrades) |
| Backup run returned raw error text | Now uses the generic error helper |
| Raw user records sent to the browser | Fixed (found 8 Dec 2026): two profile-update responses returned the whole user row and the 2FA fields were not filtered, so the password hash and 2FA secret data could reach the browser of the person or admin making the request. `publicUser` now strips credentials, the session cut-off and 2FA secret and recovery hashes everywhere, and a test fails if a raw user row is returned again |

Still open: login token in localStorage (HttpOnly cookies), two-factor not mandatory, no CAPTCHA, member-uploaded files are not virus-scanned, and the data-protection registration and legal reviews listed above.

How these were checked: the backend and frontend type-check with no errors; the TOTP code, recovery codes, secret encryption and backup encryption have automated or scripted tests (including wrong-key and tampered-file cases); the route-guard test still passes. They have not been exercised against a live database, e-mail service or payment provider, so test each flow once locally before relying on it.
# MISA Zambia membership platform: security audit (Step 13)

**Stack found (not assumed):** React + Vite SPA, Node/Express 4 API, Prisma on MySQL, JWT sessions kept in the
browser's localStorage, bcrypt passwords, multer uploads on local disk, PrimePay mobile money, Brevo SMTP,
nginx + pm2 on a VPS. No Supabase, no row-level security: access control lives in the Express routes, so every
route was traced by hand (about 95 routes).

**How each fix was checked.** "Static" = `backend/tests/security.test.mjs` part 1 reads the code and passes (14/14
here). "Live" = part 2 needs the running server and a database, which the audit environment did not have, so
those 13 checks are written but **were not run**. Run them once on your machine before trusting this report.

## Findings, by severity

| # | Sev | Problem found | Fix | Status |
|---|-----|---------------|-----|--------|
| 1 | Critical | `POST /api/members` needed only a login and accepted a `role` field: any member could create an admin (then use the invite email to set its password) or mint free memberships | admin-only, `role` removed from allowed fields | Fixed in code. Static test passes (and fails when the bug is put back) |
| 2 | Critical | Public sign-up accepted `role` from the request (`{"role":"admin"}`) | server forces `member`; tier derived from category (fixed in step 8) | Fixed. Static test passes. Live test pending |
| 3 | Critical | Payment callbacks compared credentials with `!==`; with the two env vars empty, empty strings passed, so a member could mark their own payment completed | fail closed when not configured, constant-time compare, a "paid" claim is confirmed with PrimePay before activation, a completed payment cannot be changed by a replay | Fixed in code. Static test passes. Live test pending. **Needs a real PrimePay test payment** |
| 4 | High | `GET /api/subscriptions/current`, `/api/certificates/current`: any member could read (and trigger changes for) any member's records | members limited to their own id | Fixed in code. Live test pending |
| 5 | High | `GET /api/announcements` was public | sign-in required; members see only their own audience | Fixed in code. Live test pending |
| 6 | High | `DELETE /api/documents/:id`: any member could delete any document | owner or admin only | Fixed in code |
| 7 | High | Session token placed in URLs for document viewing (`?token=`): leaks into logs, history, Referer | single-document links that expire in 15 minutes; the `?token=` form is removed and tested for | Fixed in code. Live check: open a document as admin |
| 8 | High | CORS open to every website | only this site (`CORS_ORIGINS`, default `APP_BASE_URL`; localhost allowed in development only) | Fixed. Static test; live test pending |
| 9 | High | Uploads trusted the browser-declared type and embedded the original filename in the stored name; rejected uploads stayed on disk | first-bytes check (PDF/PNG/JPEG), generated filenames, rejected files deleted, upload rate limit | Fixed. Live test pending |
| 10 | High | Raw database/Prisma error text returned to the browser (63 places) | `publicError()` logs the detail server-side, generic message in production; JSON 404 and a last-resort handler (no stack traces) | Fixed. Static test passes |
| 11 | Medium | Role trusted from the token for up to 24h; deleted or demoted users stayed powerful; a password reset left old sessions alive | role read from the database on every request; `tokenValidAfter` ends sessions on reset/rotation; tokens carry issuer, audience, algorithm and live 12h | Fixed in code. **Needs `prisma db push`** |
| 12 | Medium | Reset/invite tokens stored in plain text | stored as SHA-256; lookup by hash | Fixed. Static test passes. Old unused links stop working |
| 13 | Medium | Audit log could be forged (actor taken from the request body) and wiped via the API (step 7) | actor from the verified token; delete route removed | Fixed |
| 14 | Medium | CSV exports ran cell text as formulas (`=HYPERLINK(...)` in a member name); audit CSV did not quote commas | formula-safe, properly quoted | Fixed in code |
| 15 | Medium | Emails inserted names/reasons/messages as raw HTML | escaped | Fixed in code |
| 16 | Medium | No security headers; no limits on forgot/reset/set-password or uploads; no general API limit | headers in the API and nginx (CSP, HSTS, nosniff, frame, referrer, permissions); limits added | Fixed. Headers verified only live/nginx |
| 17 | Low | Raw card numbers accepted by an unused route | off unless `ENABLE_CARD_PAYMENTS=true` (keeps the server out of PCI scope) | Fixed |
| 18 | Low | Backups readable by any local user; "Restore" returned success without restoring | modes 700/600; restore now says it is manual | Fixed |
| 19 | Low | Login timing differed for unknown emails; bcrypt cost 10 | equal-time dummy compare; cost 12 for new passwords | Fixed |
| 20 | Info | Hard-coded admin passwords in `seedAdmins.ts` and in old docs | removed (earlier steps) and re-checked | Fixed in code. **Treat both old passwords as burned: rotate** |

## "Don't expose the admin side online": what this means in practice
* **Every admin API route is enforced on the server** (`requireAdmin`, role read live from the database). A static
  test fails the build if a new route is added without protection; the live test hits every admin GET route
  with no token and with a member token.
* **Optional network lock:** set `ADMIN_ALLOWED_IPS="ip1,ip2"` in `backend/.env`. Admin sign-in and every admin
  request from any other address is refused. Leave empty if your admins have changing IP addresses (common on
  mobile networks); a VPN with a fixed address is the better route there.
* **The admin screens cannot be hidden by URL**: the site is one single-page app, so the admin screens are
  part of the same files as the member screens. They show no data without an admin login, but their code can be
  read. A separate admin site would need a different build and is an architectural decision I did not make.
* Admin pages are kept out of search engines in the SEO step (`noindex`, `robots.txt`).

## Not fixed: needs a decision or more work
1. **Session token still lives in localStorage.** Any XSS would expose it. Mitigations added: strict CSP (no inline
   scripts), 12h life, instant revocation. The real fix (HttpOnly cookies + CSRF protection) changes how login
   works for every user, so I did not do it without your approval.
2. **No email verification at sign-up and no CAPTCHA.** Anyone can create draft accounts with any address. Rate
   limits help. Verification would change the sign-up flow.
3. **No two-factor authentication for admins.** Strongly recommended for these two accounts.
4. **Dependencies not audited.** `npm audit` needs internet access; earlier runs reported 27 findings (3
   critical). Run `npm audit --omit=dev` in both folders and send me the output.
5. **Backups are plain SQL on the same server** (contain all personal data). Encrypt them and copy them off the
   server (see `docs/DEPLOYMENT.md`).
6. **Uploads are not virus-scanned** (type and content-type checked only).
7. **Account enumeration is accepted in two places** for usability: "email already registered" at sign-up and the
   "account set up by MISA, no password yet" message at login.
8. **In-memory counters** (invite and reminder cooldowns) reset when the server restarts. Rate limits likewise run
   per server process.

## Before going live: checklist
- [ ] `cd backend && npx prisma db push` (adds `tokenValidAfter`), then `npx tsc --noEmit` in `backend/` and `npm run typecheck` at the root
- [ ] `backend/.env` on the VPS: `NODE_ENV=production`, `CORS_ORIGINS=https://misamembership.online`, a **new**
      `JWT_SECRET` (`openssl rand -hex 32`), new DB password, new PrimePay and Brevo keys, PrimePay callback
      username/password **set** (callbacks are refused while they are empty), `chmod 600 backend/.env`
- [ ] Rotate both admin passwords: `cd backend && npm run set-admin-password -- <email>`
- [ ] Deploy the new `deploy/nginx.misamembership.online.conf`, run certbot, confirm HTTP redirects to HTTPS
- [ ] Check headers: `curl -sI https://misamembership.online | grep -iE "strict|content-security|x-frame|nosniff"`
- [ ] Run the live tests against a local copy: `cd backend && npm run test:security`
- [ ] Manual payments: one reported payment confirmed by finance, one marked "can't find it", one recorded directly by finance (see `docs/PAYMENTS.md`). If PrimePay is used: one real test payment and one failed one
- [ ] `git log --all -p -S'Misa#' | head` prints nothing; `git ls-files | grep -Ei "\.env|\.sql|uploads/"` prints nothing
- [ ] Decide on `ADMIN_ALLOWED_IPS`; each admin turns on two-factor (Settings); set `BACKUP_ENCRYPTION_KEY` and `BACKUP_PASSPHRASE`

---

## Update, 8 December 2026: items closed since the audit

| Item | Status |
|---|---|
| Announcement e-mails ignored the "agree to communications" box | Fixed: only members who agreed are e-mailed; the admin sees how many were sent and how many skipped. Everyone still sees the announcement in the dashboard |
| No e-mail verification at sign-up | Built, then removed at MISA's request (admins review every application anyway). Residual risk: a person can register with someone else's address; consider CAPTCHA if spam appears |
| No self-service data export or deletion | Added: `GET /api/me/export`, `DELETE /api/me` (password required, members only). Deletion removes personal details, applications, documents (files too) and announcement receipts; payment and subscription rows stay without personal details; audit entries are anonymised |
| No two-factor sign-in for admins | Added: TOTP (RFC 6238, checked against the official test vectors), encrypted secret, 8 single-use recovery codes, lock after 5 wrong codes, audit entries. **Not forced**: each admin must turn it on. `npm run reset-2fa -- <email>` clears it from the server |
| Backups were plain SQL | Optional AES-256-GCM encryption for in-app backups (`BACKUP_ENCRYPTION_KEY`) and AES-256 for the nightly script (`BACKUP_PASSPHRASE`). **Turn it on in production and keep the passphrase off the server** |
| Placeholder backup routes | Removed (they stored rows but never ran a backup or restore) |
| `npm audit` findings (backend) | 0: `uuid` replaced by Node's `crypto.randomUUID`, `nodemailer` upgraded, `qs` pinned. Frontend: `react-router` and `zod` remain (fixes are major upgrades) |
| Backup run returned raw error text | Now uses the generic error helper |

Still open: login token in localStorage (HttpOnly cookies), two-factor not mandatory, no CAPTCHA, member-uploaded files are not virus-scanned, and the data-protection registration and legal reviews listed above.

How these were checked: the backend and frontend type-check with no errors; the TOTP code, recovery codes, secret encryption and backup encryption have automated or scripted tests (including wrong-key and tampered-file cases); the route-guard test still passes. They have not been exercised against a live database, e-mail service or payment provider, so test each flow once locally before relying on it.

---

## Update, 10 December 2026: manual payments, Finance role, payment-method switch

| Item | Status |
|---|---|
| Someone who approves members could also mark them paid | Prevented: only a `finance` account records and confirms payments; admins get 403 on those routes. Finance gets 403 on every admin route (members, documents, applications, audit, backups, settings, announcements, stats) and can open proofs of payment only, never ID documents |
| Admin override could create payment records | Refused (403). Tier/validity overrides need a reason and appear under Manual changes and in the audit log |
| Payment amount trusted from the browser | Never: the fee is computed on the server and below-fee payments are refused |
| Double confirmation / duplicate payments | The confirm step claims the row atomically (second call changes nothing); references are unique and normalised; receipts are unique and sequential |
| Proof-of-payment uploads | Same hardening as documents (type, size, file signature, generated names, short-lived links); reports are rate limited and capped at 3 open per member; the generic upload route refuses the proof type |
| Members saw internal payment fields | Members now receive a trimmed view of their own payments |
| PrimePay routes while switched off | Refused with 409; callbacks check credentials first, then are acknowledged and ignored |
| CSV export formula injection | Cells starting with `=`, `+`, `-`, `@`, tab or CR are neutralised |
| Admin and finance accounts counted as members | Excluded from member lists and statistics unless they hold a genuine membership |

Tests: unit tests for the money rules, the confirm/renew core (run against an in-memory database), eligibility and email escaping; static
route-classification tests; opt-in live tests in `backend/tests/security.test.mjs` (see `docs/PAYMENTS.md`). The live tests and the database
changes have **not** been run against a real server in the build environment: run them locally before deploying.
