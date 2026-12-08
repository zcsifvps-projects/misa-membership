# MISA Zambia Membership Platform: Memory (rebuilt version, 7 Dec 2026)

React/Vite/TypeScript frontend, Node/Express/Prisma/MySQL backend. Domain to host: misamembership.online. **Not yet deployed.**
The old VPS and its member data are gone (hosting lapsed, no dump found). This version was rebuilt from the last
recoverable copy (Sep 2 state), the chat history and the handoff files, then extended with the patches below.

## Situation and conventions
- Private GitHub repo: github.com/zcsifvps-projects/misa-membership (history was reset once to remove leaked secrets; check it stays clean).
- **Member data is lost.** MISA must be told. Recovery routes: re-registration (+ the draft-reminder emails), Brevo logs, PrimePay merchant history, MISA's own records.
- Admins (two): Micheal Njovu par@misazambia.org.uk, Clare Tembo pacb@misazambia.org.uk. Old passwords are burned: rotate with `server/src/setAdminPassword.ts` at deploy.
- Everything after the recovered base was applied as **numbered Python patch scripts** (`docs/patches/stepN_*.py`). Each asserts its anchors and writes nothing on a mismatch. Workflow: copy from Windows Downloads into the project root, run, type-check, move to `docs/patches/`, commit, push.
- Type checks: root `npx tsc --noEmit -p tsconfig.app.json`, server `cd server && npx tsc --noEmit`. Both were clean after step 13. Install with `npm install --legacy-peer-deps`.
- Local dev (WSL): `npm run dev` starts API (port 3002) + Vite (8081; 8080 is taken). Vite proxies /api to 3002. MySQL runs in Docker `misa-mysql` on port 3307 (db misadb). Schema is applied with `npx prisma db push` (the 0_init migration is stale; there is no real migration history). Seed: `src/seedAdmins.ts` (needs ADMIN_SEED_PASSWORD), `src/seedCertConfig.ts`. Hard-refresh (Ctrl+Shift+R) after front-end changes.
- Many files use CRLF; patch scripts read/write LF (git diffs for those files are noisy but harmless).
- No SMTP locally: emails are skipped and logged. Reset and invite tokens are stored hashed, so you cannot read a link from the database; test the set-password flow with a real Brevo key.
- Hosting plan: Hostinger VPS with pm2 (user's existing one). `deploy/` has SETUP_VPS.md, ecosystem.config.js, backup.sh (db + uploads, nightly), deploy.sh, nginx config. Set up nginx + certbot, cron backup, copy backups off the server.

## Completed (steps 1-14)
1. v7 fixes: admin tier/category override, Valid Until in member API, members read own payments, no fake payments on admin overrides.
2. Set-password/invite flow (`/api/auth/set-password`, PASSWORD_NOT_SET 403, auto invite email, 2-minute resend cooldown, clearer old-link messages).
3. Portable backup dir (`BACKUP_DIR`), mysqldump MySQL8 flags, certificate print size, deploy kit.
4. Recovered certificate (mobile PDF via html2canvas+jspdf), MemberList tier/category UI on the current file, student category type.
5-6. Type-check clean (province/district types, institutional analytics key, etc.).
7. Real last-login time returned; audit logs can no longer be deleted via the API.
8. **Registration wizard** `src/pages/RegistrationWizard.tsx` (3 steps; draft + requires_info members are redirected to /register and resume; step 2 autosaved in localStorage; resubmission after info request updates the same application). Server: role/tier/category set by server on register, application resubmission, documents/applications locked to owner/admin, student tier rule, `expectedGraduation` column.
9. Dashboard initial stats fix. 10. Draft-member reminder emails (card on Approvals, 7-day cooldown, batches of 100) + graduation date in the approval panel.
11. Payment hardening and plain-language failure reasons, no logout on slow server (AuthContext retries, only 401/403 drops the token), renewal reminder emails (30 and 7 days, `renewalReminderStage`), admin password tool.
12. Polish (no palette change): single Sonner toaster, landing-page motion, flat dashboard surfaces, press feedback, easing tokens.
13. **Security** (`docs/SECURITY.md`, `server/tests/security.test.mjs`): POST /api/members now admin-only (was open to any member and accepted a role = admin takeover); callbacks fail closed + confirmed with PrimePay; IDOR fixes (subscriptions, certificates, announcements, document delete); short-lived per-document links (`?ft=`), session token never in URLs; CORS restricted (`CORS_ORIGINS`); upload magic-byte check + generated filenames; safe errors (`publicError`); JWT issuer/audience/HS256, role read live from DB, `tokenValidAfter` revokes sessions on reset; reset tokens hashed; actor identity from token; headers + rate limits; card route off unless `ENABLE_CARD_PAYMENTS=true`; optional `ADMIN_ALLOWED_IPS`.
14. **SEO / answer engines / compliance** (`docs/SEO_AEO_GEO.md`): `index.html` metadata + JSON-LD + noscript copy generated from `src/content/*.json` (`node scripts/sync-seo.mjs`), `usePageMeta` hook, noindex on private screens, sitemap/robots (deliberate AI-crawler policy), llms.txt, security.txt, six policy pages in `public/<slug>/index.html`, About + 9 FAQs + footer links, lazy-loaded screens, real MISA favicon (old one was the template's "d"), nginx with clean URLs/real 404/noindex header/gzip/www redirect. `npm run check:seo` passes locally.

## Decisions to remember
- Students are category `individual` + tier `student` (keeps approval screen and payment rules working); a category `student` also works for admin overrides.
- Associate = 50% of the chosen category's fee, enforced server-side.
- Landing page keeps its static prices (Associate shown as 50%): do not switch it to raw DB prices.
- robots.txt does NOT block /login, /reset-password or /dashboard (noindex must be readable). Training crawlers are disallowed, search/answer crawlers allowed.
- Token still lives in localStorage (accepted risk, mitigated by CSP and 12h life). HttpOnly cookies deferred.
- Static content is single-sourced: `src/content/membership.json` (fees, categories, FAQs) and `organisation.json` (contact facts, verified from zambia.misa.org/contact-us). Change there, then run sync-seo and check:seo.

## Open (in priority order)
1. **Deploy to the Hostinger VPS** (needs: VPS check output, who controls DNS for misamembership.online). Then real end-to-end run: sign-up, approval, real test payment (success and failure), certificate on a phone, emails.
2. Run the 13 live security tests (`cd server && npm run test:security`), `npm audit --omit=dev` in both folders (earlier 27 findings, 3 critical, unexamined), and the first production `npm run build`.
3. At deploy: rotate admin passwords, new JWT_SECRET, new PrimePay + Brevo keys, set PrimePay callback username/password (callbacks are refused while empty), `NODE_ENV=production`, `CORS_ORIGINS`, `chmod 600 server/.env`, cron backup + off-server copy.
4. Legal/MISA decisions: register as data controller with the Office of the Data Protection Commissioner; appoint a DPO; breach procedure; data stored outside Zambia (Hostinger, Brevo) vs the Act's localisation rule: get legal advice; retention periods; reconcile the refund FAQ (says refund on rejection but fees are paid after approval); confirm governing-law wording; age rules.
5. Product gaps: announcement emails ignore the communication-consent box; no self-service data export/delete; no email verification or CAPTCHA at sign-up; no 2FA for admins (recommended next feature); backups are plain SQL (encrypt); legacy fake backup routes remain (`/api/backup/configs` etc.); student KYC not shown on certificate; mobile KYC label complaint never reproduced.
6. Set up Search Console (DNS TXT) and Bing, submit sitemap, run the post-deploy curl checks in `docs/SEO_AEO_GEO.md`; monthly AI-visibility baseline.

## Reference
- Env names (server/.env): DATABASE_URL, PORT=3002, JWT_SECRET, APP_BASE_URL, SMTP_HOST/PORT/USER/PASS/FROM (Brevo: smtp-relay.brevo.com:587, sender noreply@misamembership.online), PRIMEPAY_* incl. callback username/password, BACKUP_DIR, ADMIN_SEED_PASSWORD, CORS_ORIGINS, ADMIN_ALLOWED_IPS, ENABLE_CARD_PAYMENTS, NODE_ENV.
- Key routes: POST /api/auth/{register,login,forgot-password,reset-password,set-password}; /api/applications (+ /mine, /:id/approve|reject|request-info|under-review|reactivate); /api/documents (+ /upload, /links, /file/:id?ft=); /api/payments/mobile-money/{initiate,status,callback}; /api/subscriptions/activate-from-payment; /api/admin/draft-reminders; /api/members; /api/audit (read-only).
- Tiers (bronze, silver, gold, student, institutional, associate) come from the `membershipconfig` table; fees: Gold K500, Silver K300, Bronze K200, Student K100, Institutional K2,000, Associate half.
- Zambia provinces/districts (10/116): `src/constants/zambia.ts`.
- Verified org facts: MISA Zambia, Plot 3814 Martin Mwamba Road, Olympia Park, Lusaka; P.O. Box 32295; +260 211 294285/6; info@misazambia.org.uk; official site zambia.misa.org (already links to the platform).
- Docs in repo: `docs/SECURITY.md`, `docs/SEO_AEO_GEO.md`, `deploy/SETUP_VPS.md`, `docs/history/` (old handoffs, passwords redacted), `docs/patches/` (every applied script).
