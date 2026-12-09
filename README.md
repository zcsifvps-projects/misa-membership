# MISA Zambia Membership Platform
### Online membership management for the Media Institute of Southern Africa (MISA) Zambia Chapter

A full-stack web platform that replaces paper membership forms: people register online, upload their documents,
MISA staff review and approve applications, members pay by Mobile Money and download a digital membership certificate.

**Production domain:** https://misamembership.online
**Official MISA Zambia site:** https://zambia.misa.org
**Admin sign-in:** same address as members (`/login`); admin screens only appear for admin accounts

---

## Overview

The platform handles the whole membership life cycle for MISA Zambia: registration, KYC application review, payment,
certificate, renewal and communication. Everything an admin does is recorded in an audit log.

> **Note for new maintainers:** the original server was lost and the code was rebuilt from an earlier copy plus recorded
> changes. All member data from the old server is gone. Rebuild notes are in `docs/archive/`. Before going live, read
> [docs/SECURITY.md](docs/SECURITY.md) and [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), and rotate every secret.

---

## Role Structure

| Role | Where they sign in | Access |
|------|--------------------|--------|
| `admin` | `/login` | Everything: members, applications, payments, tiers, announcements, analytics, backups, audit logs, settings |
| `member` | `/login` | Own dashboard: application status, profile, subscription, payments, certificate, announcements |
| `guest` | not signed in | Landing page, FAQ, fee list, sign-up, sign-in, password reset |

---

## Features

### For Applicants and Members
- **3-step registration wizard** (Account, Your details, Documents and submit) for Individuals, Students and Organisations
- **Draft saved automatically**: progress is kept on the device, and returning members resume where they stopped
- **Province and district** (10 provinces, 116 districts) captured for everyone
- **Smart fields**: phone numbers space themselves as you type and accept `097 123 4567` or `+260 97 123 4567`; NRC numbers add their slashes (`123456/78/1`)
- **Preview before you upload**: members can open any chosen file (PDF or image) in a window before submitting, and later preview or download what they uploaded
- **Wide screens**: step 2 of the wizard shows the sections side by side; on phones they stack
- **Student fields**: institution, course, expected graduation date, academic supervisor
- **Document upload** (PDF, PNG, JPEG, up to 10 MB), checked by file content, stored under generated names
- **Application tracking**: submitted, under review, more information requested, approved or rejected, with the admin's message
- **Mobile Money payment** (PrimePay) after approval, with a receipt email
- **Membership number** in the format `MZ-YYYY-NNNN`
- **Digital certificate**: print on desktop, one-tap PDF on phones, signatories set by admins
- **Renewal reminders**: in-app banner plus e-mails at set stages before expiry
- **Set-password and reset-password** by e-mail link, with show/hide password
- **Your data**: members can download a copy of everything held about them or delete their own account (payment records are kept without personal details)

### Public Website and Compliance
- **Plain-language landing page**: who MISA Zambia is, who can join, fees, how to apply, and nine FAQs
- **Policy pages**: Privacy, Terms, Cookies, Refunds, Accessibility and Contact, served as static pages
- **Search and answer-engine readiness**: titles, descriptions, canonical links, structured data (JSON-LD), sitemap, `robots.txt`, `llms.txt`, `security.txt`, social image
- **Private screens are not indexed**: sign-in, password reset and the dashboard carry `noindex`, also sent by nginx
- **One source of facts**: fees, FAQs and contact details live in `frontend/src/content/*.json`; `npm run check:seo` fails if the page, the structured data and the plain-text copy disagree

### For Admins
- **Overview dashboard** with live counts, recent members and revenue
- **Member directory**: search, filter by status, tier, category, province and district; edit profile, tier, category and validity; suspend; CSV export
- **Add member**: admin creates a member and the member gets a 24-hour set-password e-mail
- **Approvals**: review, request more information, approve or reject, with e-mail to the applicant
- **Draft reminders**: one click e-mails everyone who signed up but never submitted (limited to once per 7 days per person)
- **Payments**: completed payments with payer details and total received
- **Membership tiers**: edit fees and features (Bronze, Silver, Gold, Student, Institutional, Associate)
- **Announcements**: target all, active members, a tier or students; shown in every member's dashboard and e-mailed only to members who agreed to receive communications (the admin sees how many were e-mailed)
- **Analytics**: members by tier, category, status and province/district
- **Backup and disaster recovery**: real `mysqldump` backups from the Backup tab
- **Audit logs**: filterable, exportable, cannot be deleted from the app
- **Two-factor sign-in for admins** (authenticator app and one-time recovery codes), set up from Settings
- **Encrypted backups** (optional): in-app and nightly backups can be encrypted with a passphrase
- **Admin password rotation** script and optional IP restriction for admin access

---

## Tech Stack

### Frontend (`frontend/`)
| Technology | Purpose |
|-----------|---------|
| React 18 + TypeScript | UI framework |
| Vite 6 | Dev server and build |
| React Router v6 | Routing |
| Tailwind CSS + shadcn/ui (Radix) | Styling and components |
| Sonner | Notifications (single toaster) |
| html2canvas + jsPDF | Certificate PDF on mobile |
| Recharts | Analytics charts |

### Backend (`backend/`)
| Technology | Purpose |
|-----------|---------|
| Node.js 18/20 + Express 4 | REST API |
| Prisma 5 + MySQL 8 | Database access and schema |
| JSON Web Tokens + bcrypt | Sessions and password hashing |
| Multer | Document upload |
| express-rate-limit | Rate limiting |
| Nodemailer + Brevo SMTP | Transactional e-mail |
| PrimePay (PrimeNet) | Mobile Money collections |

### Infrastructure
| Service | Purpose |
|---------|---------|
| VPS (Ubuntu) | Hosting |
| nginx | Serves `frontend/dist`, proxies `/api`, blocks direct `/uploads`, security headers, HTTPS |
| pm2 | Keeps the API running |
| certbot | HTTPS certificates |
| Brevo | E-mail delivery (domain verified with DKIM and DMARC) |
| GitHub | Version control (private repository) |

---

## Database Schema

Defined in `backend/prisma/schema.prisma` (MySQL). Main tables:

| Table | Purpose |
|-------|---------|
| `user` | Accounts and member profile: role, membership status, tier, category, member number, province, district, reset-token hash, two-factor fields (encrypted secret, recovery-code hashes), `tokenValidAfter` (ends old sessions) |
| `registrationapplication` | KYC application: personal or organisation details, employment, supervisor, consent, review trail, rejection reason |
| `document` | Uploaded files per application: type, status, verifier, rejection reason |
| `subscription` | Membership period per user: tier, start and end date, amount, renewal reminder stage |
| `payment` | Payment records: amount, method, status, transaction id, tier |
| `membershipconfig` | Tier prices and features (editable by admins) |
| `systemconfig` | Key/value settings such as certificate signatories |
| `announcement`, `announcementrecipient` | Messages and who received or read them |
| `auditlog` | Who did what, when, from which address |
| `backup`, `backupconfig` | Records of backups made from the Backup tab (`restorepoint` and `disasterrecoveryplan` are unused leftovers) |

Tier keys: `bronze`, `silver`, `gold`, `student`, `institutional`, `associate`. Students are category `individual` with tier `student`.

---

## API Overview

All routes are under `/api` and require a login unless listed as public. A test fails if an unprotected route is added by accident.

| Group | Examples |
|-------|----------|
| Auth (public) | `POST /auth/register`, `/auth/login`, `/auth/forgot-password`, `/auth/reset-password`, `/auth/set-password` |
| Account | `GET /me/export`, `DELETE /me`, admins: `/auth/2fa/status`, `/auth/2fa/setup`, `/auth/2fa/enable`, `/auth/2fa/disable` |
| Members | `GET /members`, `GET/PUT/DELETE /members/:id`, `POST /members` (admin) |
| Applications | `POST /applications`, `PUT /applications/:id`, `/applications/:id/under-review`, `/applications/:id/request-info` |
| Documents | upload, list, single-document links that expire in 15 minutes |
| Payments | `POST /payments/mobile-money/initiate`, status, PrimePay callback (public, verified), `GET /payments` |
| Subscriptions and tiers | `/subscriptions`, `/membership-config` (public read) |
| Announcements, analytics, stats, audit | `/announcements`, `/stats`, `/analytics`, `/audit` |
| Backup | `/backup/*` (admin) |
| Health (public) | `GET /health` returns `{"status":"ok"}` when the API and database are up |

### E-mail templates (`backend/src/emailTemplates.ts`)
Welcome, member invite, password reset, application under review, approved, rejected,
more information needed, payment receipt, announcement, draft reminder, renewal reminder, account deleted.

---

## Key Flows

### Registration and approval
1. Applicant creates an account in wizard Step 1 (a draft is saved at once).
2. Step 2 captures category-specific details; Step 3 uploads documents, records consent and submits.
3. Admin opens Approvals, clicks Review (applicant is told it is under review), then approves, rejects or requests more information.
4. On approval the applicant pays by Mobile Money; the callback is verified with PrimePay before membership is activated.
5. The member number is issued and the certificate becomes available.

### Admin-added members
Admin adds a member, the member receives a 24-hour link, sets a password and signs in. A member who tries to sign in before setting a password is told so and is e-mailed a fresh link.

### Sessions
Login returns a 12-hour token. The role is read from the database on every request, and a password reset or rotation signs the account out everywhere.

---

## Key Technical Notes

- Use `npx prisma db push` for schema changes (the project has always used it). Never add `--accept-data-loss` outside local development.
- Member documents live in `uploads/` outside the web root; nginx returns 404 for direct `/uploads/` access and files are served only through authenticated API routes.
- Backups: the Backup tab dumps the database only; `deploy/backup.sh` (cron) also archives `uploads/`. Set `BACKUP_ENCRYPTION_KEY` (app) and `BACKUP_PASSPHRASE` (cron) so backups are encrypted, keep the passphrase off the server, and keep a copy of the files off the server.
- Hard-refresh (Ctrl+Shift+R) after a frontend build before judging a fix: cached files have misled testing before.
- `npm install --legacy-peer-deps` is required for this project.
- Without SMTP settings e-mails are logged, not sent. Without PrimePay settings payments and callbacks are refused.

---

## Local Setup (Windows with WSL, or Linux/macOS)

**1. Database** (Docker MySQL on port 3307, so it never touches another MySQL on 3306):
```bash
docker run -d --name misa-mysql -p 3307:3306 \
  -e MYSQL_ROOT_PASSWORD=RootLocal_456 -e MYSQL_DATABASE=misadb \
  -e MYSQL_USER=misa -e MYSQL_PASSWORD=LocalDevPass_123 \
  mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
```

**2. Install and configure**
```bash
npm run install:all
cp backend/.env.example backend/.env      # then edit: DATABASE_URL, JWT_SECRET, APP_BASE_URL, ADMIN_SEED_PASSWORD
cd backend && npx prisma generate && npx prisma db push
npm run seed:admins && npm run seed:cert && cd ..
```

**3. Run**
```bash
docker start misa-mysql                   # if the container is stopped
npm run dev                               # API on :3002 and the site on the address Vite prints
```
Sign in with `par@misazambia.org.uk` or `pacb@misazambia.org.uk` and the `ADMIN_SEED_PASSWORD` you set.
Without SMTP settings no e-mail is sent (it is only logged in the API terminal).
If Vite prints a port other than 8080, set `APP_BASE_URL` in `backend/.env` to match.

**4. Checks**
```bash
npm run typecheck                         # frontend and backend
npm run test:security                     # 14 static checks; 13 more run when the API is up
npm run test:unit                         # two-factor (RFC 6238 vectors) and recovery-code tests
npm run check:seo                         # SEO and compliance checks (no server needed)
npm run sync:seo                          # regenerate index.html structured data after editing frontend/src/content/*.json
```

---

## Deployment

Full steps: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md). In short: install Node, MySQL, nginx, pm2 and certbot, create the
database, clone the repository, create `backend/.env` from the example, build both parts, seed the admins, start with
`pm2 start deploy/ecosystem.config.js`, enable the nginx site and HTTPS, and schedule `deploy/backup.sh`.
Later updates: `bash deploy/deploy.sh`.

---

## Project Structure

```
misa-platform/
├── README.md
├── package.json                  # root scripts: install:all, dev, build, typecheck, test:security
├── backend/                      # Express + Prisma API
│   ├── .env.example              # every variable explained
│   ├── prisma/schema.prisma
│   ├── src/
│   │   ├── server.ts             # routes, auth, uploads, payments, backups
│   │   ├── emailTemplates.ts, mailer.ts
│   │   ├── primePayIntegration.ts, dpoPayIntegration.ts
│   │   ├── membershipFees.ts
│   │   └── seed*.ts, setAdminPassword.ts
│   └── tests/security.test.mjs
├── frontend/                     # React + Vite site
│   ├── .env.example
│   ├── index.html                # metadata and JSON-LD are generated from src/content (npm run sync:seo)
│   ├── vite.config.ts, tailwind.config.ts
│   ├── scripts/                  # sync-seo.mjs, seo-check.mjs
│   ├── public/                   # robots, sitemap, llms.txt, security.txt, icons, policy pages (privacy/, terms/ ...)
│   └── src/
│       ├── pages/                # Index, Login, RegistrationWizard, ResetPassword, Dashboard, NotFound
│       ├── components/           # dashboard tabs, member list, certificate, approvals, UI kit
│       ├── services/             # API clients
│       ├── content/              # membership.json, organisation.json: single source for fees, FAQs, contact facts
│       ├── contexts/ config/ constants/ types/ hooks/ lib/ utils/
├── deploy/                       # nginx, pm2, backup and deploy scripts
└── docs/
    ├── SECURITY.md               # audit findings and status
    ├── SEO_AEO_GEO.md            # search, answer-engine and compliance work, with post-deploy checks
    ├── DEPLOYMENT.md
    ├── requirements/             # original MISA forms and customer journey
    └── archive/                  # rebuild history and applied patch scripts
```

---

## Environment Variables Checklist

### `backend/.env` (see `backend/.env.example`)
- [ ] `DATABASE_URL`, `JWT_SECRET`, `APP_BASE_URL` (required)
- [ ] `NODE_ENV=production`, `CORS_ORIGINS` (production)
- [ ] `ADMIN_SEED_PASSWORD` (first setup)
- [ ] `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (e-mail)
- [ ] `PRIMEPAY_API_KEY`, `PRIMEPAY_CALLBACK_USERNAME`, `PRIMEPAY_CALLBACK_PASSWORD` (payments)
- [ ] `ADMIN_ALLOWED_IPS`, `BACKUP_DIR` (optional)

### `frontend/.env` (optional)
- [ ] `VITE_API_BASE_URL` only if the site and API are on different domains

---

## Status and Known Limitations

- Static security checks pass; the live checks, a real PrimePay payment and real e-mail delivery must be tested on your own setup.
- Login tokens are kept in the browser's local storage (12-hour life, strict content-security policy). Moving them to HttpOnly cookies is a larger change that needs live testing and is still open. Two-factor sign-in is available for admins but not forced.
- `npm audit`: the backend reports 0 issues; the frontend still lists `react-router` and `zod`, whose fixes need major upgrades (test before upgrading).
- There is no CAPTCHA and no e-mail confirmation at sign-up (per-address rate limits apply), so someone can register with another person's address; admins review every application before approval.
- Added in the last pass and compiled and unit-tested but not yet exercised against a live database: data export and deletion, admin two-factor sign-in, encrypted in-app backups. Test each once locally after `prisma db push`.
- Landing-page fees are static on purpose (so search engines and the plain-text copy see them). Change them in `frontend/src/content/membership.json`, run `npm run sync:seo` and `npm run check:seo`, and keep them equal to the tier prices in the admin Tiers screen.
- The legal wording of the policy pages is a plain-language draft and needs review by MISA and a lawyer (data-protection registration, data stored outside Zambia, retention periods, refund wording).
- Data-protection duties (Zambia Data Protection Act, 2021) are MISA's responsibility; see `docs/SECURITY.md`. This README is not legal advice.

## Roadmap
- Search Console and Bing set-up, sitemap submission and the post-deploy checks in `docs/SEO_AEO_GEO.md`
- HttpOnly cookie sessions; force two-factor for admins
- CAPTCHA at sign-up if spam appears
- Production PrimePay credentials and a recorded end-to-end payment test

---

## Author

Built for **MISA Zambia** by the **Zambian Cyber Security Initiative Foundation** (https://www.zcsfi-foundation.org).
