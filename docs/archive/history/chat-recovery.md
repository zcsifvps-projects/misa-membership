\# RECOVERY — MISA membership platform (rebuild notes from chat history)

The chat title is not visible to me, so I named this file after the project.

\#\# READ THIS FIRST — what this file is and is not

\- \*\*No change to the production server was made from this chat.\*\* All server and frontend edits listed under "Production changes" were done in a separate session (Claude Code or another chat) and reached this chat only as the user-uploaded summaries \`MISA\_MEMORY.md\` (Last updated: July 3, 2026\) and \`MISA\_HANDOFF\_FINAL.md\` (Last updated: July 4, 2026).  
\- The final server code for those edits is \*\*not in this chat\*\*. I cannot give you "the final version of the code" for them. Where I could not, I say so instead of guessing.  
\- Several code snippets in this chat are \*\*my proposals\*\* (in \`MISA\_UX\_Recommendations.md\` and the FIX lists). Some of them differ from what the memory files say was actually applied. I mark every such snippet as PROPOSAL.  
\- No per-message timestamps exist in this chat. Dates below come only from: the memory files (July 3 and July 4, 2026), screenshot filenames (2026-06-29 and 2026-07-04), and the pptx title slide ("June 2026"). Everything else is ordered by sequence only.  
\- Secrets are not reproduced. The memory files contain the two admin passwords in plaintext; they are not copied here. Treat them as compromised and rotate them.

\---

\#\# 1\. Dated list of changes, oldest to newest

\#\#\# A. Work done in THIS chat (documents and sandbox files only, nothing on the server)

1\. (anchor: screenshots 2026-06-29) Read the 12 admin and member screenshots and the MISA site text.  
2\. Built \`MISA\_Zambia\_Platform\_Handover.pptx\` (18 slides) with pptxgenjs in the sandbox. The first run showed the wrong screenshots on several slides. Final fix: images pre-resized to \`slide\_imgs/\*.jpg\` and referenced by \`path:\`, with the corrected filename mapping in section 2\.  
3\. Wrote \`MISA\_Zambia\_Walkthrough\_Script.md\` (first talk script, based on screenshots only).  
4\. Unzipped \`misamembership\_online.zip\` into the sandbox and read the code. Those tool outputs are no longer in my context, so I cannot re-quote them.  
5\. Wrote \`MISA\_Walkthrough\_Script.md\` (second script, based on the code scan).  
6\. Wrote \`MISA\_Handover\_Readiness\_Audit.md\` (mock data, hardcoded values, missing endpoints, auth gaps found in the zip).  
7\. Wrote \`FIX\_LIST.md\`, then \`FIX\_LIST\_ADDENDUM.md\` (FIX 19–22), then \`MISA\_COMPLETE\_FIX\_LIST.md\`. That file was later appended with FIX 23 (student path), FIX 24–25 (real fees and Associate), and FIX 26–27 (migrating offline members), and its build-order section was edited twice.  
8\. Wrote \`MISA\_Post\_Fix\_Demo\_Script.md\`, rewrote it as \`MISA\_Demo\_Script.md\` (removed "before/after" framing), deleted the Post\_Fix file, then rewrote \`MISA\_Demo\_Script.md\` again in non-technical language.  
9\. Wrote \`MISA\_UX\_Recommendations.md\` twice (first version superseded; second version, written after re-extracting the newer zip, is final).  
10\. (anchor: July 3–4, 2026\) Read \`MISA\_MEMORY.md\` and \`MISA\_HANDOFF\_FINAL.md\` and produced a status summary.  
11\. (anchor: screenshots 2026-07-04) Reviewed 8 screenshots (member list, backup tab, audit logs, sidebar, KYC upload, registration x3). Produced an on-screen audit widget (not a file).  
12\. Wrote \`MISA\_FINAL.md\`.  
13\. Reviewed a DevTools Network screenshot (logout-on-refresh). See the caveat in section 7\.

\#\#\# B. Production changes reported in the memory files (done OUTSIDE this chat)

Reported complete as of July 3–4, 2026:  
\- Security: JWT fails loudly if \`JWT\_SECRET\` is missing; membership-config write routes use \`requireAdmin\`; \`app.set('trust proxy', 1)\`; card \`/return\` self-activation closed (verifies real status via \`fetchCollectionStatus\`); server-side tier eligibility (\`assertTierAllowedForUser\`, about line 584 in \`server/src/server.ts\`; gold paying silver returns HTTP 403); multer \`fileFilter\` limited to PDF/PNG/JPEG with a 10MB limit and clean 400 errors (a \`.txt\` upload returned 400).  
\- Payments/UI: card UI removed (Mobile Money only, button text "Pay with Mobile Money"); Airtel/Zamtel/MTN channel tiles; members see only their assigned tier (Available Plans gated on \`isApproved\`); payment messaging reworded to explain PrimePay re-prompts.  
\- Analytics/audit: Recent Activity shows only completed and failed payments; Audit Logs request sends the Authorization header; logout logs the real name; IP and user-agent captured on login, logout, submit, payment-initiate, approval.  
\- Admin: Permissions and Monitoring sections removed; 2 admins seeded; admin \`membershipTier\` set to "admin".  
\- Batch C: Overview state banners (draft, pending, approved-not-active, active, expired); state variables around lines \~40–44 of \`OverviewTab.tsx\` (\`isDraftMember\` etc.).  
\- Batch D: member number \`MZ-YYYY-NNNN\` (schema, generation in \`activateSubscription\`, returned by \`/me\`, register, login, shown on certificate and Overview).  
\- Batch E: red rosette removed, blue MISA seal added; admin-configurable signatories (\`systemconfig\` table, \`GET\`/\`PUT /api/config/certificate\`, \`SettingsTab.tsx\`, admin-only Settings nav).  
\- Batch F: sidebar \`md:\` to \`lg:\`; main padding changed; certificate mobile scaling reworked. Badge consolidation was skipped.  
\- Batch G: real backup engine (backend). Frontend \`BackupManager.tsx\` replacement reported in the July 4 file as done ("New simplified BackupManager.tsx UI").  
\- Admin KYC document View (inline preview modal) and working Download.  
\- Data wipe (July 4): kept 2 admins, \`membershipconfig\` pricing, \`systemconfig\`, the "Manual Backups" config; cleared all members, applications, payments, subscriptions, documents, audit logs, announcements, backup records, demo accounts.  
\- A pre-wipe DB backup was taken: \`PRE-WIPE\_20260704\_065519.sql\`.

Contradiction to resolve: the July 3 file says the BackupManager frontend was pending, the July 4 file says it was done, and your July 4 screenshot (Image 2\) still showed the old four-tab Backup UI. I cannot tell which is true on the server.

\---

\#\# 2\. Files created or modified

\#\#\# 2.1 Files created in the sandbox by this chat (not production)  
These live in \`/mnt/user-data/outputs/\` and were presented to you. They are documentation, not server code. If you did not download them, tell me and I will reprint any of them in full from this chat.

\- \`MISA\_Zambia\_Platform\_Handover.pptx\` (generated by \`/home/claude/create\_presentation.js\`)  
\- \`MISA\_Zambia\_Walkthrough\_Script.md\`, \`MISA\_Walkthrough\_Script.md\`, \`MISA\_Handover\_Readiness\_Audit.md\`  
\- \`FIX\_LIST.md\`, \`FIX\_LIST\_ADDENDUM.md\`, \`MISA\_COMPLETE\_FIX\_LIST.md\` (final, with appended sections H, I, J)  
\- \`MISA\_Demo\_Script.md\` (final \= the non-technical rewrite)  
\- \`MISA\_UX\_Recommendations.md\` (final \= second version)  
\- \`MISA\_FINAL.md\`

\- \`RECOVERY\_MISA\_membership\_platform.md\` (this file)  
\- Deleted: \`MISA\_Post\_Fix\_Demo\_Script.md\`

pptx screenshot mapping that was FINAL (the first mapping was wrong; it came from the order the images appeared in the chat, not the filenames):  
\`\`\`  
memberMgmt    \-\> Screenshot\_2026-06-29\_091336.png  
approvals     \-\> Screenshot\_2026-06-29\_091321.png  
subscription  \-\> Screenshot\_2026-06-29\_083049.png  
monitoring    \-\> Screenshot\_2026-06-29\_083159.png  
permissions   \-\> Screenshot\_2026-06-29\_091156.png  
analytics     \-\> Screenshot\_2026-06-29\_083117.png  
backupDR      \-\> Screenshot\_2026-06-29\_083146.png  
userOverview  \-\> Screenshot\_2026-06-29\_092000.png  
kycForm       \-\> Screenshot\_2026-06-29\_092150.png  
notifications \-\> Screenshot\_2026-06-29\_092209.png  
memberSub     \-\> Screenshot\_2026-06-29\_092124.png  
memberProfile \-\> Screenshot\_2026-06-29\_092227.png  
\`\`\`  
Failed attempts: base64-embedded images (wrong slide content persisted); a \`.convert('RGB')\`-less JPEG save (RGBA error).

\#\#\# 2.2 Production files touched (reported only; final code NOT in this chat)

For each file below the final code is \*\*not recoverable from this chat\*\*. What is known is listed, plus any PROPOSAL text I wrote that may differ from what was applied.

\*\*\`server/src/server.ts\`\*\* (compiled to \`server/dist/server.js\`). Known changes, no code available:  
\- \`import { execFile } from 'child\_process'\` added.  
\- Routes added before the old \`/api/backup/configs\` route: \`POST /api/backup/run\`, \`GET /api/backup/list\`, \`GET /api/backup/download-file/:id\`, \`PUT /api/backup/reminder\` (all admin).  
\- Helpers added: \`parseDbUrl()\`, \`humanSize()\`, \`getManualBackupConfigId()\`.  
\- \`mysqldump\` run with the password passed via the \`MYSQL\_PWD\` environment variable, not a CLI argument. Writes to \`/home/misamembership/db-backups/\`. Records size and timestamp in the \`backup\` table, attached to an auto-created "Manual Backups" \`backupconfig\` row (to satisfy a foreign key). Writes \`backup\_last\_run\` to \`systemconfig\`.  
\- \`/api/backup/list\` returns \`lastRun\`, \`daysSinceLastBackup\`, \`reminderEnabled\`, \`reminderDue\` (= enabled and 7 or more days).  
\- \`app.set('trust proxy', 1)\`.  
\- \`assertTierAllowedForUser\` (tier eligibility), JWT fail-loud, \`requireAdmin\` on membership-config writes, multer \`fileFilter\`, card \`/return\` verification via \`fetchCollectionStatus\`.

\- Member-number generation inside \`activateSubscription\` (idempotent); \`memberNumber\` included in \`/me\`, register and login responses.  
\- \`GET /api/config/certificate\` (public), \`PUT /api/config/certificate\` (admin).  
\- Audit logging with IP and user-agent on login, logout, submit, payment-initiate, approval.  
\- Old fake backup routes (configs, restore-points, dr-plans, health) intentionally left in place.

PROPOSAL (my text, \`MISA\_UX\_Recommendations.md\`; the memory file implies the applied version differs, since it mentions a "same-millisecond dup risk" that this count-based snippet would not describe the same way):  
\`\`\`typescript  
// After subscription is created and before returning response:  
const existingUser \= await prisma.user.findUnique({ where: { id: userId } });  
if (\!existingUser?.memberNumber) {  
  const year \= new Date().getFullYear();  
  const count \= await prisma.user.count({  
    where: { memberNumber: { startsWith: \`MZ-\${year}-\` } }  
  });  
  const memberNumber \= \`MZ\-$year-${String(count \+ 1).padStart(4, '0')}\`;  
  await prisma.user.update({ where: { id: userId }, data: { memberNumber } });  
}  
\`\`\`

\*\*\`server/prisma/schema.prisma\`\*\*: see section 3\.

\*\*\`src/pages/Dashboard.tsx\`\*\*: known changes (code not available):  
\- Certificate \`memberId\` changed from \`user.id.substring(0, 8).toUpperCase()\` to \`user.memberNumber \|\| 'Pending Assignment'\`.  
\- Fetches \`/api/config/certificate\` and passes six signatory props to the certificate.  
\- Mobile overlay and top bar \`md:hidden\` to \`lg:hidden\`.  
\- Main content padding, confirmed in the memory file: \`p-4 md:p-8\` to \`px-4 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-8\`.

\*\*\`src/components/dashboard/Sidebar.tsx\`\*\*: breakpoint \`md:\` to \`lg:\`. The original class string (from my scan) was:  
\`\`\`  
md:relative md:inset-y-auto md:left-auto md:z-auto md:translate-x-0 md:flex md:shrink-0  
\`\`\`  
Every \`md:\` prefix became \`lg:\` (the memory file confirms the change, not the exact final string). A "Settings" nav button (admin-only) was added.

\*\*\`src/components/MembershipCertificate.tsx\`\*\*: known changes: always-visible red \`.award-ribbon\` block and all its CSS removed; blue seal JSX and CSS added; six signatory props (the memory file does not give their names); mobile scaling reworked. Per the memory file, the applied scaling approach is "scale the inner \`.certificate-outer\` \+ wrapper height \= scaled height", with the smallest breakpoint raised from 0.35 to 0.42. This differs from my PROPOSAL below, which was NOT what was applied.

Original CSS (from my scan, the thing that was replaced):  
\`\`\`css  
@media (max-width: 1100px) { .certificate-wrapper { transform: scale(0.8); margin-bottom: \-40mm; } }  
@media (max-width: 800px)  { .certificate-wrapper { transform: scale(0.55); margin-bottom: \-90mm; } }  
@media (max-width: 500px)  { .certificate-wrapper { transform: scale(0.35); margin-bottom: \-130mm; } }  
\`\`\`  
Original hardcoded signatories, replaced by admin-configurable props: "Austin Kayanda" (National Director) and "Dyson Goma" (Chairperson-Membership Committee). The original certificate title read "INDIVIDUAL MEMBERSHIP CERTIFICATE" (visible in your screenshot).

PROPOSAL, seal JSX (my text; the memory file says the applied seal was "elaborate", so it may differ):  
\`\`\`tsx  
\<div className="official-seal"\>  
  \<div className="seal-ring-outer"\>  
    \<div className="seal-ring-inner"\>  
      \<div className="seal-core"\>  
        \<span className="seal-line-1"\>MISA\</span\>  
        \<span className="seal-line-2"\>ZAMBIA\</span\>  
        \<span className="seal-divider"\>✦\</span\>  
        \<span className="seal-line-3"\>OFFICIAL\</span\>  
        \<span className="seal-line-4"\>MEMBER\</span\>  
      \</div\>  
    \</div\>  
  \</div\>  
\</div\>  
\`\`\`  
PROPOSAL, seal CSS:  
\`\`\`css  
.official-seal {  
    position: absolute;  
    bottom: 14mm;

   right: 12mm;  
    width: 30mm;  
    height: 30mm;  
    z-index: 3;  
    pointer-events: none;  
}

.seal-ring-outer {  
    width: 100%;  
    height: 100%;  
    border-radius: 50%;  
    background: radial-gradient(circle at 38% 32%, \#4a7fd4 0%, \#1e3a8a 50%, \#0f2060 100%);  
    box-shadow:  
        0 0 0 1.2mm \#ffffff,  
        0 0 0 2.2mm \#1e3a8a,  
        0 0 0 3mm \#b8d0f8,  
        0 2mm 5mm rgba(0,0,0,0.3);  
    display: flex;  
    align-items: center;  
    justify-content: center;  
    background-image:  
        repeating-conic-gradient(from 0deg, rgba(255,255,255,0.06) 0deg 8deg, transparent 8deg 16deg),  
        radial-gradient(circle at 38% 32%, \#4a7fd4 0%, \#1e3a8a 50%, \#0f2060 100%);  
}

.seal-ring-inner {  
    width: 70%;  
    height: 70%;  
    border-radius: 50%;  
    border: 0.4mm solid rgba(255,255,255,0.3);  
    display: flex;  
    align-items: center;

   justify-content: center;  
}

.seal-core {  
    display: flex;  
    flex-direction: column;  
    align-items: center;  
    justify-content: center;  
    color: \#ffffff;  
    text-align: center;  
    gap: 0.3mm;  
}

.seal-line-1 { font-size: 6.5pt; font-weight: 700; letter-spacing: 0.8mm; text-transform: uppercase; }  
.seal-line-2 { font-size: 5pt; font-weight: 600; letter-spacing: 0.5mm; color: \#c8deff; }  
.seal-divider { font-size: 7pt; color: \#a0c4ff; line-height: 1; }  
.seal-line-3 { font-size: 5.5pt; font-weight: 700; letter-spacing: 0.4mm; color: \#d8eaff; }  
.seal-line-4 { font-size: 5pt; font-weight: 600; letter-spacing: 0.3mm; color: \#b0d0ff; }  
\`\`\`

\*\*\`src/components/dashboard/OverviewTab.tsx\`\*\*: five state banners (draft, pending, approved-not-active, active, expired), wrapped in a fragment at the top of the member branch; the active banner shows the \`MZ-\` number; "My Membership" card shows Member ID and a payment-reference note. Final code not available. Full PROPOSAL JSX is in \`MISA\_UX\_Recommendations.md\`, FIX 8\. Not duplicated here because it is long and may not match what was applied.

\*\*\`src/components/dashboard/SubscriptionTab.tsx\`\*\*: known changes: Available Plans gated on \`isApproved\`; member sees only their assigned tier; card removed, Mobile Money only; channel tiles for Airtel/Zamtel/MTN (colored initial badges until \`airtel.png\`, \`zamtel.png\`, \`mtn.png\` are placed in \`public/\`); payment messaging reworded. The original code was \`const memberTiers \= tiers.filter(t \=\> t.isActive)\`. Final code not available.

\*\*\`src/components/dashboard/SettingsTab.tsx\`\*\*: new file. Contains the signatory editor and saves via \`PUT /api/config/certificate\`. Final code not available. PROPOSAL layout is in \`MISA\_UX\_Recommendations.md\`, FIX 4\.

\*\*\`src/components/dashboard/BackupManager.tsx\`\*\*: replaced (old version: about 700 lines, four fake tabs). The new version was generated in another session and I never saw it. Described design: "Back up now" button, due-reminder alert, weekly-reminder Switch, list of backups (date, size, status, download). Download is fetch-to-blob with the Authorization header. Uses only \`alert\`, \`button\`, \`card\`, \`label\`, \`switch\` UI components. Not recoverable from this chat.

\*\*Admin KYC document viewer\*\*: inline preview modal (image and PDF) plus working Download in the admin approvals UI. The file name and the endpoint used are not stated anywhere in this chat.

\*\*Audit Logs component\*\*: Authorization header added to its fetch. File name not stated.

\*\*Admin seeding and data wipe scripts\*\*: not shown in this chat (see section 7).

\---

\#\# 3\. SQL, Prisma schema and migration changes

Prisma is used with \`db push\`, not \`migrate\` (stated in the memory files). I have no SQL statement text from the actual runs.

1\. \`user.memberNumber String? @unique\`, added via \`db push\`. The prompt about the new nullable unique column was answered \`y\`. The exact schema line applied is reported, not shown. The proposal line was \`memberNumber  String?  @unique  // e.g. MZ-2025-0001\`.  
2\. New table \`systemconfig\` (key/value), created via \`db push\`. Exact column definitions are not in this chat. PROPOSAL (my text; real model name is probably lowercase \`systemconfig\`, matching how the memory file names tables):  
\`\`\`prisma  
model SystemConfig {  
  id        String   @id @default(uuid())  
  key       String   @unique  
  value     String  
  updatedAt DateTime @updatedAt  
  updatedBy String?  
}  
\`\`\`  
3\. \`systemconfig\` rows referenced by name in the memory files: \`backup\_last\_run\`, \`backup\_reminder\_enabled\`. Six seeded certificate-signatory defaults exist (Austin Kayanda / Dyson Goma); their exact key names were not stated. My proposed key names were \`cert\_signatory\_1\_name\`, \`cert\_signatory\_1\_title\`, \`cert\_signatory\_1\_script\`, \`cert\_signatory\_2\_name\`, \`cert\_signatory\_2\_title\`, \`cert\_signatory\_2\_script\` (UNCONFIRMED).  
4\. \`backupconfig\` row "Manual Backups" is auto-created by \`getManualBackupConfigId()\` (exact fields unknown). It appears in your screenshot with retention 365 days, type "manual \- full backup", enabled.  
5\. Data wipe (July 4): no SQL text is in this chat. Reported cleared: members (except 2 admins), registrationapplication, payment, subscription, document, auditlog, backup records, announcements and recipients, demo accounts. Reported kept: \`systemconfig\`, \`membershipconfig\`, "Manual Backups" \`backupconfig\`.  
6\. Restore command stated in the memory file: \`mysql ... misamdb \< file.sql\`. Full flags are not stated except as in the backup command in section 6\.

Tables named in this chat (pre-existing, from my scan of the zip): \`user\`, \`subscription\`, \`payment\`, \`document\`, \`registrationapplication\`, \`membershipconfig\`, \`backup\`, \`backupconfig\`, \`restorepoint\`, \`disasterrecoveryplan\`, \`auditlog\`, announcement tables. The exact full schema is in the zip (\`server/prisma/schema.prisma\`) but its contents are no longer in my context, and the zip may be older than the production schema.

\---

\#\# 4\. Environment variables (names only)

Confirmed by the memory files or the chat:  
\- \`JWT\_SECRET\` (server now fails loudly if missing)

\- \`DATABASE\_URL\` (MySQL, parsed for the backup dump)  
\- \`PRIMEPAY\_CARD\_BASE\_URL\` (was on the PrimePay test URL; production swap pending credentials)  
\- \`MYSQL\_PWD\` (set per-process by the backup route when it runs \`mysqldump\`, not a \`.env\` entry)

Present in the original \`.env\` but names no longer in my context: the other PrimePay/DPO credentials and URLs. Not recoverable from this chat.

Proposed but never built (email blocked on MISA SMTP details): \`SMTP\_HOST\`, \`SMTP\_PORT\`, \`SMTP\_SECURE\`, \`SMTP\_USER\`, \`SMTP\_PASSWORD\`, \`EMAIL\_FROM\_NAME\`, \`EMAIL\_FROM\_ADDRESS\`.

\---

\#\# 5\. Routes, email templates, constants

New or changed routes (all reported, code not available):  
\- \`POST /api/backup/run\` (admin)  
\- \`GET /api/backup/list\` (admin)  
\- \`GET /api/backup/download-file/:id\` (admin; streams the \`.sql\`)  
\- \`PUT /api/backup/reminder\` (admin)  
\- \`GET /api/config/certificate\` (public)  
\- \`PUT /api/config/certificate\` (admin)  
\- Changed behavior: payment initiation now enforces tier eligibility (403); upload route restricted to PDF/PNG/JPEG and 10MB; \`/me\`, register and login now return \`memberNumber\`.  
\- nginx proxies \`/api\` and \`/uploads\` to \`127.0.0.1:3002\`; \`/uploads\` is served without auth (open issue).

Email templates: none exist. The email system was never built.

Constants and values:  
\- Member number format: \`MZ-YYYY-NNNN\` (first after the wipe: \`MZ-2026-0001\`).  
\- Backup directory: \`/home/misamembership/db-backups/\`. Reminder is due at 7 or more days.  
\- Upload limit: 10MB; allowed types: PDF, PNG, JPEG.  
\- Tier fees, per the official MISA site you pasted (annual): Bronze K200, Silver K300, Gold K500, Student K100, Institutional K2,000; Associate pays half of the chosen tier. Your platform screenshot shows Student ZMW 100, Bronze ZMW 200, Silver ZMW 300, "per yearly". Gold and Institutional are partly cut off in the screenshot. The live values sit in the \`membershipconfig\` table.  
\- Admin accounts (emails only): \`par@misazambia.org.uk\` (Micheal Njovu), \`pacb@misazambia.org.uk\` (Clare Tembo). Passwords are in the uploaded memory files and should be rotated.

\---

\#\# 6\. Deploy steps used (from the memory files)

Frontend:  
\`\`\`bash  
cd /home/misamembership/htdocs/misamembership.online  
npm run build  
\# nginx serves dist/; hard-refresh the browser (no pm2 restart)  
\`\`\`  
Backend:  
\`\`\`bash  
cd /home/misamembership/htdocs/misamembership.online/server  
npm run build && pm2 restart misa-server  
sleep 2   \# wait before curl-testing  
\`\`\`  
Database backup (exact command from the memory file):  
\`\`\`bash  
cd /home/misamembership/htdocs/misamembership.online/server  
DBPASS=\$(grep DATABASE\_URL .env \| sed \-E 's\|.\*mysql://\[^:\]+:(\[^@\]+)@.\*\|\\1\|')  
mysqldump \-h 127.0.0.1 \-P 3306 \-u misam \-p"\$DBPASS" misamdb \> /home/misamembership/db-backups/misamdb\_\$(date \+%Y%m%d\_%H%M%S).sql  
unset DBPASS  
\`\`\`  
Environment facts: server \`srv422003\` (\`root@185.230.64.131\`), PM2 process \`misa-server\` (id 0\) on port 3002, MySQL \`misamdb\` at \`127.0.0.1:3306\` with user \`misam\`, \`/usr/bin/mysqldump\` present.

Other stated conventions: schema changes via \`db push\` (answer \`y\` for a new nullable unique column; run it without \`\| tail\` so the prompt is visible); one-off TS scripts run with \`node \-r ts-node/register src/script.ts\` (\`.bin/ts-node\` had a permissions problem). Editing lessons recorded: exact multi-line string anchors and \`sed\` failed repeatedly (bash \`\!\` history expansion, invisible whitespace); the reliable method was Python heredocs locating blocks by unique content.

\---

\#\# 7\. Not recoverable from this chat

1\. The final source of every production file listed in section 2.2. This chat never contained the server code. The only baseline is \`misamembership\_online.zip\` (uploaded twice, identical filename). Which production state it matches is unknown, and the memory file says the local zip was stale.  
2\. The new \`BackupManager.tsx\`, \`SettingsTab.tsx\`, and the final \`MembershipCertificate.tsx\`: never seen.

3\. The exact \`systemconfig\`, \`backup\`, and \`backupconfig\` column definitions and the signatory key names (only proposals exist).  
4\. Admin seeding script, \`systemconfig\` seed script, and the data-wipe script or SQL: none shown.  
5\. Contents of \`membershipconfig\` (tier prices and feature text), all member data, applications, payments, audit logs: only via a DB backup. The \`.sql\` backups (including \`PRE-WIPE\_20260704\_065519.sql\`) were stored on the lost server's \`/home/misamembership/db-backups/\`. Check whether any were downloaded through the in-app download button.  
6\. Uploaded files (KYC documents, certificates under \`/uploads/\`): the backup engine dumps the database only, not \`/uploads\`.  
7\. \`.env\` values (JWT secret, DB password, PrimePay credentials), nginx config, SSL certificates, DNS, PM2 setup, MySQL user and database creation, Node and package versions. None of this appears in the chat. No \`package.json\` was found when I listed the zip, so the dependency list is unknown.  
8\. Which fixes were applied after the July 4 handoff. You said you "performed changes" and I asked for output to verify, but no output came back. The Bug 1–4 and sidebar-merge items in \`MISA\_FINAL.md\` are therefore unconfirmed. Also, \`MISA\_FINAL.md\` was never updated for the Profile-into-Settings merge or the Bug 4 note, as I said it would be.  
9\. Logout-on-refresh root cause: I said the DevTools AI's diagnosis was confirmed. That was too strong. Your screenshot shows \`/api/auth/me\` returning 200 after the refresh, which suggests the token was being sent. Its "token not restored" explanation is a generic guess and was not verified against your code. The cause is still open.  
10\. The pptx script contents (not production) are not repeated here; they exist in this chat's earlier turns and the presented file.

Suggested rebuild order, based only on the above: (1) provision the server and restore any surviving \`.sql\` backup; (2) start from the zip and compare against the feature list in section 1B; (3) re-implement each batch using section 2 as a spec, treating all PROPOSAL snippets as starting points, not truth  
