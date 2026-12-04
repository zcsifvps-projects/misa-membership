# RECOVERY: MISA Zambia Membership Platform (this chat)

File name note: I do not know the real chat title. "misa-membership-platform-work" is taken from the description line of the compaction note at the top of this chat. Rename if needed.

## How to read this file

- Project root on the lost server: `/home/misamembership/htdocs/misamembership.online`
- Frontend source: `src/`. Backend source: `server/src/server.ts` (plus `server/src/emailTemplates.ts`, `server/prisma/schema.prisma`).
- Almost every code change in this chat was applied with a Python 3 heredoc run from the project root (`cd /home/misamembership/htdocs/misamembership.online`). Where a script ran from `server/` it is marked `cwd: server`.
- Python scripts below are reproduced exactly as they were run. Each one edits a file that already existed on the server. The BASE versions of those files are NOT in this chat (see section 7). Without the base file, an `old` anchor will not match.
- Status tags used:
  - [CONFIRMED] you pasted success output or a clean build afterwards, or a screenshot proved the result.
  - [LIKELY] no direct output pasted, but later evidence implies it was applied.
  - [UNCONFIRMED] I wrote the script, but nothing in the chat shows it was run.
  - [NOT RUN] proposed, never applied.
  - [FAILED] ran and failed (kept only so you know not to repeat it).
- Dates are inferred from timestamps in pasted output, screenshot filenames and backup filenames. Where nothing dates a step, the range is given.
- Code blocks are verbatim, including any special characters inside strings or comments. Prose in this file avoids em dashes.
- Secrets: none are reproduced. One SMTP key was visible in a screenshot in this chat and must be treated as burned (see section 7).

---

## 1. Dated list of every change (oldest to newest)

| ID | Approx. date | Change | Status |
|---|---|---|---|
| C01 | 2026-07-08 | Certificate: seal CSS moved to top-right | [LIKELY], superseded by C02 |
| C02 | 2026-07-08 | Certificate: seal moved into footer between signature and validity | [CONFIRMED] by screenshot |
| C03 | 2026-07-08 | Certificate: footer columns made equal flex so seal is centred | [CONFIRMED] clean build, later PDFs show centred seal |
| C04 | 2026-07-08 | Sandbox doc MISA_Demo_Script.md written (not on server) | n/a |
| C05 | 2026-07-08 12:31 | Landing page backup copied to `.page-backups/Index.tsx.backup_20260708_123109` | [CONFIRMED] |
| C06 | 2026-07-08 | `src/pages/Index.tsx` fully rewritten (base landing page) | [CONFIRMED] clean build |
| C07 | 2026-07-08 | Landing Batch A: hero button, centred icons, em dash text, spacing, footer spacing | [CONFIRMED] |
| C08 | 2026-07-08 | Landing FAQ plus/minus icon | [CONFIRMED] |
| C09 | 2026-07-08 | `@animate-ui` icons installed through shadcn CLI | [CONFIRMED] |
| C10 | 2026-07-08 | Animated icons wired into landing page | [CONFIRMED] clean build |
| C11 | 2026-07-08/09 | Announcements: backend GET filter (active members only, student target) | [CONFIRMED] second attempt |
| C12 | 2026-07-08/09 | Announcements: frontend audience options | [CONFIRMED] |
| C13 | 2026-07-08/09 | `announcementEmail` template appended | [CONFIRMED] |
| C14 | 2026-07-08/09 | Announcements: POST route emails the audience | [CONFIRMED] built and restarted |
| C15 | 2026-07-08/09 | Audit log: `auditlog.userId` nullable, relation optional, `prisma db push` | [CONFIRMED] |
| C16 | 2026-07-08/09 | `logAction` nulls userId when user does not exist | [CONFIRMED] |
| C17 | 2026-07-08/09 | `logAction` param type `userId?: string \| null` | [CONFIRMED] |
| C18 | 2026-07-08/09 | Audit stats: `userKey = log.userId \|\| 'system'` | [CONFIRMED] |
| C19 | 2026-07-08/09 | AuditLogViewer: "Delete Filtered" button removed | [CONFIRMED] |
| C20 | 2026-07-08/09 | Show/hide password eye on ResetPassword, Login, Register | [CONFIRMED] ResetPassword and Register by screenshot, Login [LIKELY] |
| C21 | 2026-07-08/09 | Skeleton loader on Recent Members card | [CONFIRMED] |
| C22 | 2026-07-09 ~06:30 | Data wipe SQL, rogue tier deleted, Associate tier inserted, features fixed | [CONFIRMED] (wipe SQL stopped at one UPDATE error, see section 3) |
| C23 | 2026-07-09 | `DEFAULT_TIERS` seed fixed, four `'institution'` tier comparisons fixed | [CONFIRMED] |
| C24 | 2026-07-09 | Sandbox doc MISA_HANDOFF_v4.md (not on server) | n/a |
| C25 | 2026-07-09/10 | Admin feedback fixes: KYC to user sync, profile save, under-review route and toast | [CONFIRMED] |
| C26 | 2026-07-10 | PUT /api/members/:id ownership check | [CONFIRMED] |
| C27 | 2026-07-10 ~07:34 | PUT /api/members/:id admin-only fields and server-side updatedAt (fixes false error on status change) | [CONFIRMED] |
| C28 | 2026-07-10 | WordPress membership page HTML rewritten (external, WordPress dashboard) | n/a |
| C29 | 2026-07-10 09:16 onward | Province/District feature: schema, constants, KYC, profile, stats, analytics, directory filters, CSV export, DB-driven tier filter | [CONFIRMED] |
| C30 | 2026-07-13 | Registration duplicate-email message, AuthContext tier key, SQL data fix, eight-location tier key cleanup and type fix | [CONFIRMED] |
| C31 | 2026-07-20 | Payments admin view, /api/payments user join, sidebar item, clickable Monthly Revenue card | [CONFIRMED] except PaymentsTab follow-ups |
| C32 | 2026-07-20 | PrimePay mobile-money narration includes member name | [CONFIRMED] built and restarted |
| C33 | 2026-07-20 to 2026-08-26 | `.env` SMTP_PASS spaces stripped (Gmail test) | [LIKELY], superseded by C35 |
| C34 | between C32 and 2026-08-26 | Sandbox doc PRIMEPAY_INTEGRATION.md (not on server, contains errors, see section 7) | n/a |
| C35 | 2026-08-31 | Email moved to Brevo: DNS records in Hostinger, sender added, SMTP env vars swapped, backend restarted | [CONFIRMED] by real send |
| C36 | 2026-08-31 | Add Member route: server-side error logging, then P2002 duplicate message | [CONFIRMED] built and restarted |
| C37 | 2026-09-02 06:50 | Pre-wizard backup (src, server/src, mysqldump) to `~/pre-wizard-backup-20260902/` | [CONFIRMED] |
| C38 | 2026-09-02 | Register.tsx: temporary REGISTRATION_PAUSED banner | [UNCONFIRMED] in this chat (v6 handoff from another chat says the flag exists) |
| C39 | 2026-09 | Memory notes and sandbox handoff docs (not on server) | n/a |

NOT in this chat (built in a different chat, summarised only by the uploaded v6 handoff text): RegistrationWizard.tsx, Login.tsx wizard redirect and set-password UI, POST /api/auth/set-password, 403 PASSWORD_NOT_SET login branch, memberInviteEmail wiring in Add Member, welcome email moved to wizard Step 3, App.tsx route swap. See section 7.

---

## 2. Files created or modified (final code or exact patches)

Conventions: "BASE" means the file as it existed before; it is not in this chat. Patches are listed in the order they were applied. If a later patch supersedes an earlier one it is marked.

### 2.1 `src/components/MembershipCertificate.tsx` (BASE not in this chat)

Patch C01 (cwd: project root) [LIKELY], superseded by C02 (the CSS it writes is the anchor C02 needs):

```python
f = 'src/components/MembershipCertificate.tsx'
s = open(f).read()

# Move the seal to top-right (red-circle spot). Keep the signature line.
old = ".official-seal { position: absolute; right: 30mm; bottom: 42mm; width: 38mm; height: 38mm; }"
new = ".official-seal { position: absolute; right: 26mm; top: 34mm; width: 36mm; height: 36mm; }"
assert s.count(old) == 1, f"seal rule found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ seal moved to top-right (signature line kept)")
```

Patch C02 [CONFIRMED]:

```python
f = 'src/components/MembershipCertificate.tsx'
s = open(f).read()

# 1. Move the seal markup INTO the footer, between cert-sig and cert-validity.
#    Remove it from its current spot in cert-main and place in footer.
seal_markup = """              <div className="official-seal">
                <div className="seal-ring">
                  <div className="seal-center">
                    <span className="seal-t1">MISA</span>
                    <span className="seal-t2">ZAMBIA</span>
                    <span className="seal-diamond">◆</span>
                    <span className="seal-t3">OFFICIAL</span>
                    <span className="seal-t4">MEMBER</span>
                  </div>
                </div>
              </div>
"""
# Remove from current location
assert s.count(seal_markup) == 1, f"seal markup found {s.count(seal_markup)}x"
s = s.replace(seal_markup, "")

# Insert between cert-sig and cert-validity in the footer
footer_anchor = """                </div>
                <div className="cert-validity">"""
seal_in_footer = """                </div>
                <div className="official-seal">
                  <div className="seal-ring">
                    <div className="seal-center">
                      <span className="seal-t1">MISA</span>
                      <span className="seal-t2">ZAMBIA</span>
                      <span className="seal-diamond">◆</span>
                      <span className="seal-t3">OFFICIAL</span>
                      <span className="seal-t4">MEMBER</span>
                    </div>
                  </div>
                </div>
                <div className="cert-validity">"""
assert s.count(footer_anchor) == 1, f"footer anchor found {s.count(footer_anchor)}x"
s = s.replace(footer_anchor, seal_in_footer)

# 2. Change seal CSS from absolute-positioned to in-flow (centered in footer)
s = s.replace(
    ".official-seal { position: absolute; right: 26mm; top: 34mm; width: 36mm; height: 36mm; }",
    ".official-seal { width: 32mm; height: 32mm; flex-shrink: 0; align-self: center; }"
)
# 3. Make footer align items center so seal sits nicely between
s = s.replace(
    ".cert-footer { display: flex; justify-content: space-between; align-items: flex-end; padding-top: 12mm; border-top: 0.3mm solid var(--cert-gray); }",
    ".cert-footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 8mm; padding-top: 12mm; border-top: 0.3mm solid var(--cert-gray); }"
)
open(f,'w').write(s)
print("✓ seal moved into footer center (between signature and validity)")
```

Note: the two CSS `s.replace` calls had no assert. They only apply if the base CSS text matched exactly. The screenshots show the footer layout worked, so the base text matched.

Patch C03 [CONFIRMED]:

```python
f = 'src/components/MembershipCertificate.tsx'
s = open(f).read()

# Make the three footer columns balanced: sig (left, flex:1), seal (center, auto), validity (right, flex:1 text-right)
# 1. sig takes equal flex, left-aligned
s = s.replace(
    ".cert-sig { text-align: left; min-width: 75mm; }",
    ".cert-sig { text-align: left; flex: 1; }"
)
# 2. validity takes equal flex, right-aligned (already text-align:right)
s = s.replace(
    ".cert-validity { text-align: right; }",
    ".cert-validity { text-align: right; flex: 1; }"
)
# 3. footer: keep space-between; with both sides flex:1 the seal centers
open(f,'w').write(s)
print("✓ footer columns balanced — seal now truly centered")
```

Known open issue (not fixed): certificate "Save as PDF" on mobile is cut off because `.certificate-outer` is forced to 297mm x 210mm while the phone print dialog defaults to Letter. The proposed fix (`@page { size: 297mm 210mm landscape; margin: 0; }` inside the existing `@media print` block) was NOT applied. [NOT RUN]

