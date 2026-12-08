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


### 2.2 `src/pages/Index.tsx` (landing page)

Before this chat the file was a 142 line page (hero, six benefit cards, footer with "© 2024"). The original is NOT reproduced here. It was fully replaced.

Backup taken first (C05) [CONFIRMED]:

```bash
cd /home/misamembership/htdocs/misamembership.online
mkdir -p .page-backups
cp src/pages/Index.tsx .page-backups/Index.tsx.backup_$(date +%Y%m%d_%H%M%S)
```

#### 2.2.1 BASE written by C06 [CONFIRMED]

The Python script did `open('src/pages/Index.tsx', 'w').write(content)` with `content = r'''...'''` (a raw string). Because it was raw, every `\u2019`, `\u2014`, `\u2013` below is a literal backslash sequence in the file. In JS string literals that is harmless. In JSX text it renders literally (this caused the visible `\u2014` bug that C07 and C11 repair).

File content, exactly:

```tsx
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Scale, Globe, BookOpen, Shield, Users, TrendingUp, UserPlus, FileCheck, CreditCard, Award, ChevronDown } from 'lucide-react';

const Index = () => {
  useEffect(() => {
    const els = document.querySelectorAll('.reveal');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const features = [
    { icon: Scale, title: 'Legal Defense Fund', description: 'Access legal support for journalists facing persecution for exercising their right to freedom of expression.' },
    { icon: Globe, title: 'Networking & Advocacy', description: 'Connect with local and international bodies pushing for freedom of expression and media rights.' },
    { icon: BookOpen, title: 'Capacity Development', description: 'Build your professional skills through training programs, workshops, and development opportunities.' },
    { icon: Shield, title: 'Professional Credibility', description: 'Associate with a credible and professional media body recognized across the SADC region.' },
    { icon: Users, title: 'Community & Support', description: 'Contribute to a better media operating environment alongside fellow media professionals.' },
    { icon: TrendingUp, title: 'Reference & Recognition', description: 'Receive reference letters and professional endorsements as a recognized MISA Zambia member.' },
  ];

  const memberTypes = [
    { title: 'Individual Members', body: 'All journalists and media practitioners, as well as those with an interest in media issues, can become members. Journalism and media studies students can join as student members with an endorsement from their institution.', note: 'Politicians and members of the police, military and secret services are not eligible for individual membership.' },
    { title: 'Institutional Members', body: 'Media houses such as radio stations, newspapers and online publishers can become institutional members.', note: 'State-owned media houses are not eligible; their employees may instead join as individual members.' },
    { title: 'Associate Members', body: 'Media training institutions, journalists\u2019 associations and organisations that share MISA Zambia\u2019s values can become associate members.', note: 'Associate members pay half the price of the membership category they apply for.' },
  ];

  const fees = [
    { tier: 'Gold', price: 'K500', detail: 'More than 10 years\u2019 experience with MISA Zambia' },
    { tier: 'Silver', price: 'K300', detail: '5\u20139 years\u2019 experience with MISA Zambia' },
    { tier: 'Bronze', price: 'K200', detail: 'Under 5 years\u2019 experience with MISA Zambia' },
    { tier: 'Student', price: 'K100', detail: 'For journalism/media studies students (institution-endorsed)' },
    { tier: 'Institutional', price: 'K2,000', detail: 'For eligible media houses' },
    { tier: 'Associate', price: '50%', detail: 'Half the fee of the category applied for' },
  ];

  const steps = [
    { icon: UserPlus, title: 'Register', description: 'Create your account online in minutes \u2014 no paper forms.' },
    { icon: FileCheck, title: 'Apply & Upload', description: 'Complete your application and upload your supporting documents securely.' },
    { icon: Shield, title: 'Get Reviewed', description: 'The MISA Zambia Secretariat reviews your application and keeps you informed.' },
    { icon: CreditCard, title: 'Pay Online', description: 'Once approved, pay your membership fee securely by mobile money.' },
    { icon: Award, title: 'Get Certified', description: 'Receive your official digital membership certificate and Member ID instantly.' },
  ];

  const faqs = [
    { q: 'Who can become a MISA Zambia member?', a: 'Journalists, media practitioners and those interested in media issues can join as individual members. Students can join with an institution endorsement. Media houses can join as institutional members, and aligned organisations as associate members. Politicians, police, military and secret service members are not eligible for individual membership, and state-owned media houses are not eligible for institutional membership.' },
    { q: 'How do I become a member or renew my membership?', a: 'Everything is done online through this platform. Register for an account, complete your membership application, upload your documents, and \u2014 once approved \u2014 pay your fee online. Renewals work the same way: you\u2019ll be reminded before your membership expires and can renew in a few clicks.' },
    { q: 'How do I pay my membership fee?', a: 'After your application is approved, you pay securely online through the platform using mobile money (Airtel, MTN or Zamtel). You\u2019ll receive a receipt by email and your membership activates immediately.' },
    { q: 'Will I get my money back if my application is rejected?', a: 'Yes. If your application is not accepted, your fee is refunded in full. If you have any membership questions, contact the MISA Zambia Secretariat at info@misazambia.org.uk.' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap justify-between items-center gap-3 h-24">
            <div className="flex items-center gap-4">
              <img src="/misa-logo.png" alt="MISA Zambia Logo" className="w-20 h-20 object-contain" />
            </div>
            <div className="flex items-center gap-4">
              <Link to="/login"><Button variant="ghost" className="text-gray-700 hover:text-gray-900 transition-colors">Sign In</Button></Link>
              <Link to="/register"><Button className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white transition-all hover:shadow-lg hover:-translate-y-0.5">Get Started</Button></Link>
            </div>
          </div>
        </div>
      </nav>

      <section className="py-12 sm:py-20 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold text-gray-900 mb-6 leading-tight">
            Welcome to<br />
            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">MISA Zambia Membership Platform</span>
          </h1>
          <p className="text-base sm:text-xl text-gray-600 max-w-3xl mx-auto mb-8">As a MISA Zambia member, you help build the strength and legitimacy we need to keep fighting for media freedom and freedom of expression in our country.</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/register"><Button size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white transition-all hover:shadow-xl hover:-translate-y-0.5">Become a Member</Button></Link>
            <a href="#how-it-works"><Button size="lg" variant="outline" className="transition-all hover:-translate-y-0.5">How It Works</Button></a>
          </div>
        </div>
      </section>

      <section id="benefits" className="py-20 md:py-28 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Member Benefits</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900">Why Join MISA Zambia?</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">There are many benefits to becoming a MISA Zambia member, from legal support to professional development.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} className="group h-full border border-slate-200 shadow-sm transition-all duration-300 hover:shadow-xl hover:border-blue-200 hover:-translate-y-1 reveal">
                <CardContent className="p-6">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white"><feature.icon className="h-6 w-6" /></div>
                  <h3 className="text-lg font-semibold text-gray-900">{feature.title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="who" className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Eligibility</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900">Who Can Become a Member?</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">MISA Zambia welcomes members across the media community, in three categories.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {memberTypes.map((t) => (
              <Card key={t.title} className="h-full border border-slate-200 shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 reveal">
                <CardContent className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-3">{t.title}</h3>
                  <p className="text-gray-600 leading-relaxed mb-4">{t.body}</p>
                  <p className="text-sm text-amber-800 bg-amber-50 border-l-2 border-amber-400 pl-3 py-2 rounded-r">{t.note}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="fees" className="py-20 md:py-28 bg-white">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Membership Fees</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900">Annual Membership Fees</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">Individual fees are based on your years of experience with MISA Zambia.</p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
            {fees.map((f) => (
              <Card key={f.tier} className="border border-slate-200 shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1 reveal">
                <CardContent className="p-6 text-center">
                  <h3 className="text-lg font-semibold text-gray-900">{f.tier}</h3>
                  <p className="my-2 text-3xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">{f.price}</p>
                  <p className="text-sm text-gray-600">{f.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Getting Started</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900">How It Works</h2>
            <p className="mt-4 text-gray-600 max-w-2xl mx-auto text-lg">Becoming a member is now fully online \u2014 no paper forms, no trips to the Secretariat.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s, i) => (
              <div key={s.title} className="text-center reveal">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-blue-600 text-white shadow-lg transition-transform hover:scale-110"><s.icon className="h-7 w-7" /></div>
                <div className="text-xs font-bold text-blue-600 mb-1">STEP {i + 1}</div>
                <h3 className="font-semibold text-gray-900">{s.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{s.description}</p>
              </div>
            ))}
          </div>
          <div className="text-center mt-12 reveal">
            <Link to="/register"><Button size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white transition-all hover:shadow-xl hover:-translate-y-0.5">Start Your Application</Button></Link>
          </div>
        </div>
      </section>

      <section id="faq" className="py-20 md:py-28 bg-white">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-14 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">Questions</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold text-gray-900">Frequently Asked Questions</h2>
          </div>
          <div className="space-y-4">
            {faqs.map((f) => (
              <details key={f.q} className="group border border-slate-200 rounded-lg bg-white shadow-sm transition-all hover:shadow-md reveal">
                <summary className="flex items-center justify-between cursor-pointer p-5 font-semibold text-gray-900 list-none">{f.q}<ChevronDown className="h-5 w-5 text-blue-600 transition-transform group-open:rotate-180" /></summary>
                <div className="px-5 pb-5 text-gray-600 leading-relaxed">{f.a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>

      <footer className="bg-gray-900 text-gray-400 py-12 px-4">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center gap-4 mb-6">
            <img src="/misa-logo.png" alt="MISA Zambia Logo" className="w-20 h-20 object-contain" />
            <span className="text-3xl font-bold text-white">MISA Zambia</span>
          </div>
          <p className="text-sm">&copy; 2026 MISA Zambia. All rights reserved.<br /> Developed By <a href="https://www.zcsfi-foundation.org" className="text-blue-400 hover:text-blue-300">Zambian Cyber Security Initiative Foundation</a></p>
        </div>
      </footer>

      <style dangerouslySetInnerHTML={{ __html: `
        .reveal { opacity: 0; transform: translateY(24px); transition: opacity 0.6s ease-out, transform 0.6s ease-out; }
        .reveal-visible { opacity: 1; transform: translateY(0); }
        @media (prefers-reduced-motion: reduce) { .reveal { opacity: 1; transform: none; transition: none; } }
      `}} />
    </div>
  );
};

export default Index;
```

#### 2.2.2 Patch C07 (Batch A) [CONFIRMED] (cwd: project root, apply after 2.2.1)

```python
f = 'src/pages/Index.tsx'
s = open(f).read()

# 1. Hero buttons — keep only How It Works, blue on hover
old_btns = '''          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/register"><Button size="lg" className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white transition-all hover:shadow-xl hover:-translate-y-0.5">Become a Member</Button></Link>
            <a href="#how-it-works"><Button size="lg" variant="outline" className="transition-all hover:-translate-y-0.5">How It Works</Button></a>
          </div>'''
new_btns = '''          <div className="flex justify-center">
            <a href="#how-it-works"><Button size="lg" variant="outline" className="transition-all hover:-translate-y-0.5 hover:bg-blue-600 hover:text-white hover:border-blue-600">How It Works</Button></a>
          </div>'''
assert s.count(old_btns) == 1, "hero buttons not found"
s = s.replace(old_btns, new_btns)

# 2. Benefit card icons — center with text
s = s.replace(
    '''                <CardContent className="p-6">
                  <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white"><feature.icon className="h-6 w-6" /></div>
                  <h3 className="text-lg font-semibold text-gray-900">{feature.title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{feature.description}</p>
                </CardContent>''',
    '''                <CardContent className="p-6 text-center">
                  <div className="mb-4 mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-600 group-hover:text-white"><feature.icon className="h-6 w-6" /></div>
                  <h3 className="text-lg font-semibold text-gray-900">{feature.title}</h3>
                  <p className="mt-2 text-gray-600 leading-relaxed">{feature.description}</p>
                </CardContent>'''
)

# 3. Fix literal \\u2014 -> real em dash
s = s.replace('Becoming a member is now fully online \\u2014 no paper forms', 'Becoming a member is now fully online — no paper forms')

# 4. Reduce section spacing: py-20 md:py-28 -> py-14 md:py-16
s = s.replace('py-20 md:py-28', 'py-14 md:py-16')

# 5. Footer spacing between copyright and Developed By
s = s.replace(
    '<p className="text-sm">&copy; 2026 MISA Zambia. All rights reserved.<br /> Developed By',
    '<p className="text-sm">&copy; 2026 MISA Zambia. All rights reserved.<br /><br /> Developed By'
)
open(f,'w').write(s)
print("✓ Batch A (partial): hero button, centered icons, em-dash, spacing, footer")
```

#### 2.2.3 Patch C08 (FAQ plus/minus) [CONFIRMED]

```python
f = 'src/pages/Index.tsx'
s = open(f).read()

# Swap ChevronDown for Plus/Minus toggle in FAQ.
# Replace the icon import + the FAQ summary chevron.
s = s.replace(
    "import { Scale, Globe, BookOpen, Shield, Users, TrendingUp, UserPlus, FileCheck, CreditCard, Award, ChevronDown } from 'lucide-react';",
    "import { Scale, Globe, BookOpen, Shield, Users, TrendingUp, UserPlus, FileCheck, CreditCard, Award, Plus, Minus } from 'lucide-react';"
)
# FAQ summary: plus when closed, minus when open (using group-open)
s = s.replace(
    '<summary className="flex items-center justify-between cursor-pointer p-5 font-semibold text-gray-900 list-none">{f.q}<ChevronDown className="h-5 w-5 text-blue-600 transition-transform group-open:rotate-180" /></summary>',
    '''<summary className="flex items-center justify-between cursor-pointer p-5 font-semibold text-gray-900 list-none">
                  {f.q}
                  <span className="ml-4 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-blue-600 text-blue-600">
                    <Plus className="h-4 w-4 group-open:hidden" />
                    <Minus className="h-4 w-4 hidden group-open:block" />
                  </span>
                </summary>'''
)
open(f,'w').write(s)
print("✓ FAQ icon → circle plus/minus toggle")
```

#### 2.2.4 Install of animated icons, C09 [CONFIRMED] (cwd: project root; `components.json` for shadcn already existed)

Interactive: `npx shadcn@latest add @animate-ui/icons-users-round` printed "Need to install the following packages: shadcn@4.13.0 Ok to proceed? (y)" and was answered `y`. Running with `--yes` piped through `tail` appeared to hang; run it without `tail`.

```bash
cd /home/misamembership/htdocs/misamembership.online
npx shadcn@latest add @animate-ui/icons-users-round
for icon in chart-line radio-tower blocks user upload kanban badge-check; do
  echo "y" | npx shadcn@latest add @animate-ui/icons-$icon 2>&1 | grep -E "Created|already exists|error|Error|✔" | head -5
done
```

Files the first command reported creating: `src/hooks/use-is-in-view.tsx`, `src/components/animate-ui/primitives/animate/slot.tsx`, `src/components/animate-ui/icons/icon.tsx`, `src/components/animate-ui/icons/users-round.tsx`. Each loop item created one file `src/components/animate-ui/icons/<name>.tsx`. The icon components import `motion/react`; `node_modules/motion` was present afterwards (installed by the shadcn step). Check `package.json` lists `motion`.

[FAILED] (not in the registry): `@animate-ui/icons-credit-card`, `@animate-ui/icons-wallet`, `@animate-ui/icons-banknote`. "Pay Online" therefore keeps the lucide `CreditCard` icon.

#### 2.2.5 Patch C10 (wire animated icons) [CONFIRMED]

```python
f = 'src/pages/Index.tsx'
s = open(f).read()

# 1. Replace the lucide import: keep the ones still used, add animated icon imports
old_imp = "import { Scale, Globe, BookOpen, Shield, Users, TrendingUp, UserPlus, FileCheck, CreditCard, Award, Plus, Minus } from 'lucide-react';"
new_imp = """import { Scale, Shield, CreditCard, Plus, Minus } from 'lucide-react';
import { UsersRound } from '@/components/animate-ui/icons/users-round';
import { ChartLine } from '@/components/animate-ui/icons/chart-line';
import { RadioTower } from '@/components/animate-ui/icons/radio-tower';
import { Blocks } from '@/components/animate-ui/icons/blocks';
import { User } from '@/components/animate-ui/icons/user';
import { Upload } from '@/components/animate-ui/icons/upload';
import { Kanban } from '@/components/animate-ui/icons/kanban';
import { BadgeCheck } from '@/components/animate-ui/icons/badge-check';"""
assert s.count(old_imp) == 1, "lucide import not found"
s = s.replace(old_imp, new_imp)

# 2. features array — swap the four you specified
s = s.replace("{ icon: Globe, title: 'Networking & Advocacy'", "{ icon: RadioTower, title: 'Networking & Advocacy'")
s = s.replace("{ icon: BookOpen, title: 'Capacity Development'", "{ icon: Blocks, title: 'Capacity Development'")
s = s.replace("{ icon: Users, title: 'Community & Support'", "{ icon: UsersRound, title: 'Community & Support'")
s = s.replace("{ icon: TrendingUp, title: 'Reference & Recognition'", "{ icon: ChartLine, title: 'Reference & Recognition'")

# 3. steps array — swap
s = s.replace("{ icon: UserPlus, title: 'Register'", "{ icon: User, title: 'Register'")
s = s.replace("{ icon: FileCheck, title: 'Apply & Upload'", "{ icon: Upload, title: 'Apply & Upload'")
s = s.replace("{ icon: Shield, title: 'Get Reviewed'", "{ icon: Kanban, title: 'Get Reviewed'")
s = s.replace("{ icon: Award, title: 'Get Certified'", "{ icon: BadgeCheck, title: 'Get Certified'")

# 4. render with animateOnHover — feature cards
s = s.replace(
    '<feature.icon className="h-6 w-6" />',
    '<feature.icon className="h-6 w-6" animateOnHover />'
)
# 5. render with animateOnHover — steps
s = s.replace(
    '<s.icon className="h-7 w-7" />',
    '<s.icon className="h-7 w-7" animateOnHover />'
)
open(f,'w').write(s)
print("✓ animated icons wired into benefits + how-it-works")
```

#### 2.2.6 Patch C11 (repair escapes, DB-driven prices) [UNCONFIRMED]

I gave this script and a build command, but you moved to another topic before pasting any output. It may or may not be on the lost server. It reads the public `GET /api/membership-config` endpoint (no auth) and falls back to static prices.

```python
f = 'src/pages/Index.tsx'
s = open(f).read()

# 1. Repair the literal escapes (they were written as raw text, not unicode)
s = s.replace('\\u2019', '\u2019').replace('\\u2014', '\u2014').replace('\\u20139', '\u20139')
s = s.replace('\\u2013', '\u2013')

# 2. Descriptions stay in code; prices come from the DB.
old = """  const fees = [
    { tier: 'Gold', price: 'K500', detail: 'More than 10 years\u2019 experience with MISA Zambia' },
    { tier: 'Silver', price: 'K300', detail: '5\u20139 years\u2019 experience with MISA Zambia' },
    { tier: 'Bronze', price: 'K200', detail: 'Under 5 years\u2019 experience with MISA Zambia' },
    { tier: 'Student', price: 'K100', detail: 'For journalism/media studies students (institution-endorsed)' },
    { tier: 'Institutional', price: 'K2,000', detail: 'For eligible media houses' },
    { tier: 'Associate', price: '50%', detail: 'Half the fee of the category applied for' },
  ];"""
new = """  // Descriptions live here (marketing copy). Prices come from the database so a fee
  // change in the admin panel is reflected on this page immediately.
  const FEE_DETAILS: Record<string, string> = {
    gold: 'More than 10 years\u2019 experience with MISA Zambia',
    silver: '5\u20139 years\u2019 experience with MISA Zambia',
    bronze: 'Under 5 years\u2019 experience with MISA Zambia',
    student: 'For journalism/media studies students (institution-endorsed)',
    institutional: 'For eligible media houses',
    associate: 'For media training institutions and journalists\u2019 associations',
  };
  const FEE_ORDER = ['gold', 'silver', 'bronze', 'student', 'institutional', 'associate'];
  const FALLBACK_FEES = [
    { tier: 'Gold', price: 'K500', detail: FEE_DETAILS.gold },
    { tier: 'Silver', price: 'K300', detail: FEE_DETAILS.silver },
    { tier: 'Bronze', price: 'K200', detail: FEE_DETAILS.bronze },
    { tier: 'Student', price: 'K100', detail: FEE_DETAILS.student },
    { tier: 'Institutional', price: 'K2,000', detail: FEE_DETAILS.institutional },
    { tier: 'Associate', price: 'K100', detail: FEE_DETAILS.associate },
  ];

  const [fees, setFees] = useState(FALLBACK_FEES);

  useEffect(() => {
    fetch('/api/membership-config')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((rows: Array<{ tier: string; name: string; price: number; isActive?: boolean }>) => {
        const active = (rows || []).filter((r) => r.isActive !== false);
        if (!active.length) return;
        const ordered = active.sort(
          (a, b) => FEE_ORDER.indexOf(a.tier) - FEE_ORDER.indexOf(b.tier)
        );
        setFees(
          ordered.map((r) => ({
            tier: r.name,
            price: 'K' + Number(r.price).toLocaleString(),
            detail: FEE_DETAILS[r.tier] || '',
          }))
        );
      })
      .catch(() => { /* keep the fallback prices */ });
  }, []);"""
assert s.count(old) == 1, f"fees array found {s.count(old)}x"
s = s.replace(old, new)

# useState needs importing
s = s.replace("import { useEffect } from 'react';", "import { useEffect, useState } from 'react';")
open(f,'w').write(s)
print("✓ escapes repaired; prices now read from /api/membership-config")
```

If C11 was never applied, the live page still shows literal `\u2019`-style text only where those sequences sit in JSX text (the "How It Works" subtitle was fixed by C07; the strings inside JS literals render correctly).


### 2.3 Announcements (C11 to C14)

#### 2.3.1 `server/src/server.ts`, GET /api/announcements filter (C11)

First attempt [FAILED] (blank line between `});` and `filter = {` was not in my anchor, assert found 0x). Do not use it. Final working script [CONFIRMED] (cwd: project root). It does two independent replaces, each guarded:

```python
f = 'server/src/server.ts'
s = open(f).read()

if 'broadcastTargets' in s:
    print("• already applied")
else:
    # Replace the select line to include tier + status
    a1 = "select: { membershipCategory: true }\n      });"
    if a1 in s:
        s = s.replace(a1, "select: { membershipCategory: true, membershipTier: true, membershipStatus: true }\n      });", 1)
        print("  ✓ select expanded")
    else:
        print("  ⚠ select line not matched — check whitespace")

    # Replace the filter OR block
    a2 = """      filter = {
        OR: [
          { target: 'all' },
          ...(user?.membershipCategory ? [{ target: user.membershipCategory }] : []),
          { recipients: { some: { userId: String(userId) } } }
        ]
      };"""
    if a2 in s:
        b2 = """      const isActiveMember = user?.membershipStatus === 'active';
      const broadcastTargets: string[] = [];
      if (isActiveMember) {
        broadcastTargets.push('all');
        if (user?.membershipCategory) broadcastTargets.push(user.membershipCategory);
        if (user?.membershipTier === 'student') broadcastTargets.push('student');
      }
      filter = {
        OR: [
          ...(broadcastTargets.length ? [{ target: { in: broadcastTargets } }] : []),
          { recipients: { some: { userId: String(userId) } } }
        ]
      };"""
        s = s.replace(a2, b2, 1)
        print("  ✓ filter block replaced")
    else:
        print("  ⚠ filter block not matched — will need line-based")

    open(f,'w').write(s)
```

Original base text this replaced (from your paste), so you can recognise the old block: the handler did `const user = await prisma.user.findUnique({ where: { id: String(userId) }, select: { membershipCategory: true } });` followed by a blank line and `filter = { OR: [ { target: 'all' }, ...(user?.membershipCategory ? [{ target: user.membershipCategory }] : []), { recipients: { some: { userId: String(userId) } } } ] };`.

#### 2.3.2 `src/components/dashboard/AnnouncementsTab.tsx` (C12) [CONFIRMED] (cwd: project root)

```python
f = 'src/components/dashboard/AnnouncementsTab.tsx'
s = open(f).read()

# add 'student' to the target type
s = s.replace(
    "const [target, setTarget] = useState<'all' | 'individual' | 'institutional' | 'custom'>('all');",
    "const [target, setTarget] = useState<'all' | 'individual' | 'student' | 'institutional' | 'custom'>('all');"
)
# new audience options + relabel 'all'
s = s.replace(
    """                        <SelectItem value="all">All Registered Members</SelectItem>
                        <SelectItem value="individual">Individual Category Only</SelectItem>
                        <SelectItem value="institutional">Institutional Category Only</SelectItem>
                        <SelectItem value="custom">Select Specific Members</SelectItem>""",
    """                        <SelectItem value="all">All Active Members</SelectItem>
                        <SelectItem value="individual">Individual Members</SelectItem>
                        <SelectItem value="student">Student Members</SelectItem>
                        <SelectItem value="institutional">Institutional Members</SelectItem>
                        <SelectItem value="custom">Select Specific Members</SelectItem>"""
)
open(f,'w').write(s)
print("✓ frontend: added Student, relabeled to Active Members")
```

#### 2.3.3 `server/src/emailTemplates.ts`, new template `announcementEmail` (C13) [CONFIRMED]

Appended with a shell heredoc. It relies on an existing helper `shell(title, bodyHtml, { label, url })` in that file (not in this chat, see section 7).

```bash
cat >> /home/misamembership/htdocs/misamembership.online/server/src/emailTemplates.ts << 'TSEOF'

export const announcementEmail = (name: string, title: string, content: string) => ({
  subject: `MISA Zambia: ${title}`,
  html: shell(
    title,
    `<p>Dear ${name},</p>
     <div style="margin:12px 0;padding:12px 16px;background:#f9fafb;border-left:3px solid #1e3a8a;border-radius:4px;">${content.replace(/\n/g, '<br>')}</div>
     <p style="font-size:13px;color:#6b7280;">You are receiving this because you are a MISA Zambia member.</p>`,
    { label: 'Open your dashboard', url: process.env.APP_BASE_URL || 'https://misamembership.online' }
  ),
});
TSEOF
```

#### 2.3.4 `server/src/server.ts`, POST /api/announcements emails the audience (C14) [CONFIRMED]

```python
f = 'server/src/server.ts'
s = open(f).read()

# add import for announcementEmail
old_imp = "import { welcomeEmail, applicationApprovedEmail, applicationRejectedEmail, infoRequestedEmail, paymentReceiptEmail, passwordResetEmail } from './emailTemplates';"
new_imp = "import { welcomeEmail, applicationApprovedEmail, applicationRejectedEmail, infoRequestedEmail, paymentReceiptEmail, passwordResetEmail, announcementEmail } from './emailTemplates';"
assert s.count(old_imp) == 1, "email import not found"
s = s.replace(old_imp, new_imp)

# wire email into the POST /api/announcements route, before res.json(newAnnouncement)
old = """      include: {
        recipients: true
      }
    });

    res.json(newAnnouncement);"""
new = """      include: {
        recipients: true
      }
    });

    // Email the targeted audience (non-blocking; skipped if SMTP not configured).
    try {
      let audience: Array<{ email: string; firstName: string; lastName: string }> = [];
      if (target === 'custom' && Array.isArray(recipientIds) && recipientIds.length) {
        audience = await prisma.user.findMany({
          where: { id: { in: recipientIds } },
          select: { email: true, firstName: true, lastName: true },
        });
      } else if (target === 'all') {
        audience = await prisma.user.findMany({
          where: { membershipStatus: 'active', role: 'member' },
          select: { email: true, firstName: true, lastName: true },
        });
      } else if (target === 'student') {
        audience = await prisma.user.findMany({
          where: { membershipStatus: 'active', role: 'member', membershipTier: 'student' },
          select: { email: true, firstName: true, lastName: true },
        });
      } else if (target === 'individual' || target === 'institutional') {
        audience = await prisma.user.findMany({
          where: { membershipStatus: 'active', role: 'member', membershipCategory: target },
          select: { email: true, firstName: true, lastName: true },
        });
      }
      for (const m of audience) {
        if (m.email) {
          const e = announcementEmail(`${m.firstName} ${m.lastName}`, title, content);
          sendEmail(m.email, e.subject, e.html).catch(() => {});
        }
      }
    } catch (mailErr) {
      console.error('[announcement] email dispatch error (non-blocking):', mailErr);
    }

    res.json(newAnnouncement);"""
assert s.count(old) == 1, f"POST response block found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ announcement email wired into POST route")
```

Note: the import line in your base `server.ts` already included `welcomeEmail ... passwordResetEmail`. Later patches (C25, section 2.8) extend this same import line again.

### 2.4 Audit log fixes (C15 to C19)

#### 2.4.1 `server/prisma/schema.prisma`, make `auditlog.userId` optional (C15)

First attempt [FAILED] (assert 0x, because a blank line sits before the `user` relation line). A backup was taken first: `cp prisma/schema.prisma prisma/schema.prisma.bak_$(date +%Y%m%d_%H%M%S)`.

Working script [CONFIRMED] (cwd: `server`):

```python
f = 'prisma/schema.prisma'
lines = open(f).readlines()

if any('userId      String?' in l or 'userId    String?' in l for l in lines):
    print("• already nullable")
else:
    in_audit = False
    changed = 0
    for i, l in enumerate(lines):
        if 'model auditlog {' in l:
            in_audit = True
        elif in_audit and l.strip() == '}':
            in_audit = False
        if in_audit:
            # make userId nullable
            if l.strip().startswith('userId') and 'String' in l and '?' not in l:
                lines[i] = l.replace('String', 'String?', 1); changed += 1
            # make the user relation optional
            if l.strip().startswith('user ') and '@relation' in l and 'user?' not in l:
                lines[i] = l.replace('user     @relation', 'user?    @relation').replace('user @relation', 'user? @relation'); changed += 1
    open(f,'w').writelines(lines)
    print(f"✓ schema updated ({changed} lines)")
```

Resulting model lines (from a later grep): `userId String?` and `user user? @relation(fields: [userId], references: [id])` inside `model auditlog`. Then:

```bash
cd /home/misamembership/htdocs/misamembership.online/server
npx prisma db push
```

Output: "Your database is now in sync with your Prisma schema." (An earlier `db push` run, before the schema edit actually applied, said "already in sync".)

#### 2.4.2 `server/src/server.ts`, `logAction` (C16, C17, C18) [CONFIRMED] (cwd: project root)

C16:

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """  try {
    return await prisma.auditlog.create({
      data: {
        id: uuidv4(),
        ...params,
        metadata: (params.metadata || {}) as Prisma.InputJsonValue,
        timestamp: new Date(),
        severity: params.severity || 'info'
      }
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
    return null;
  }"""
new = """  try {
    // The actor id is kept as a string, but the FK must reference a real user or be null.
    // System actions (or since-deleted users) get a null userId while the name/email/role
    // still record who acted. This prevents FK (P2003) failures from dropping audit entries.
    let fkUserId: string | null = params.userId || null;
    if (fkUserId) {
      const exists = await prisma.user.findUnique({ where: { id: fkUserId }, select: { id: true } });
      if (!exists) fkUserId = null;
    }
    return await prisma.auditlog.create({
      data: {
        id: uuidv4(),
        ...params,
        userId: fkUserId,
        metadata: (params.metadata || {}) as Prisma.InputJsonValue,
        timestamp: new Date(),
        severity: params.severity || 'info'
      }
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
    return null;
  }"""
assert s.count(old) == 1, f"logAction body found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ logAction nulls userId when it's not a real user (fixes P2003)")
```

C17:

```python
f = 'server/src/server.ts'
s = open(f).read()
old = """const logAction = async (params: {
  action: string;
  category: string;
  userId: string;"""
new = """const logAction = async (params: {
  action: string;
  category: string;
  userId?: string | null;"""
assert s.count(old) == 1, "logAction param type not found"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ logAction userId param now optional/nullable")
```

C18 (fixes TS error in the audit stats code once userId became nullable):

```python
f = 'server/src/server.ts'
s = open(f).read()
old = "      const userKey = log.userId;"
new = "      const userKey = log.userId || 'system';"
assert s.count(old) == 1, f"userKey line found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ userKey coerces null → 'system'")
```

Then `cd server && npm run build` (clean) and `pm2 restart misa-server`.

#### 2.4.3 `src/components/AuditLogViewer.tsx`, remove the delete button (C19) [CONFIRMED]

```python
f = 'src/components/AuditLogViewer.tsx'
s = open(f).read()
old = """          <Button variant="outline" onClick={handleDeleteFiltered} className="text-red-600">
            <Trash2 className="w-4 h-4 mr-2" />
            Delete Filtered
          </Button>
"""
assert s.count(old) == 1, f"delete button found {s.count(old)}x"
s = s.replace(old, "")
open(f,'w').write(s)
print("✓ Delete Filtered button removed (audit logs now immutable in UI)")
```

(`handleDeleteFiltered` and the `Trash2` import were left in place, unused.)


### 2.5 Show/hide password eye (C20)

All run from the project root. Each assumes the BASE files already had a `Lock`/`Input` password field wrapped in a `relative` div.

#### 2.5.1 `src/pages/ResetPassword.tsx` [CONFIRMED] (screenshot shows both eyes)

```python
f = 'src/pages/ResetPassword.tsx'
s = open(f).read()

# add Eye/EyeOff import
if "Eye" not in s.split('const ResetPassword')[0]:
    # find an existing lucide import or add one
    if "from 'lucide-react'" in s:
        import re
        s = re.sub(r"import \{([^}]*)\} from 'lucide-react';",
                   lambda m: f"import {{{m.group(1).rstrip()}, Eye, EyeOff }} from 'lucide-react';", s, count=1)
    else:
        s = s.replace("import { memberService }", "import { Eye, EyeOff } from 'lucide-react';\nimport { memberService }")

# add show state (after the confirm state)
s = s.replace(
    "  const [submitting, setSubmitting] = useState(false);",
    "  const [submitting, setSubmitting] = useState(false);\n  const [showPw, setShowPw] = useState(false);"
)

# wrap both inputs with a relative container + eye button
s = s.replace(
    '<Input id="new-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />',
    '''<div className="relative">
                  <Input id="new-password" type={showPw ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" className="pr-10" />
                  <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>'''
)
s = s.replace(
    '<Input id="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter your password" />',
    '''<div className="relative">
                  <Input id="confirm-password" type={showPw ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter your password" className="pr-10" />
                  <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>'''
)
open(f,'w').write(s)
print("✓ ResetPassword: eye toggle on both fields")
```

Unknown: which branch of the import logic ran (whether `Eye` was already imported). The result worked in the browser.

#### 2.5.2 `src/pages/Login.tsx` [LIKELY] (printed ✓, no screenshot of the eye)

Assumes the base Login had `import { Loader2, Lock, Mail } from 'lucide-react';` and `const [sendingReset, setSendingReset] = useState(false);` and a password `<Input id="password" ...>` block exactly as in `old` below. The `re.sub` and the first `.replace` fail silently; only the final `assert` is checked.

```python
f = 'src/pages/Login.tsx'
s = open(f).read()

# add Eye/EyeOff to the lucide import
import re
s = re.sub(r"import \{ Loader2, Lock, Mail \} from 'lucide-react';",
           "import { Loader2, Lock, Mail, Eye, EyeOff } from 'lucide-react';", s, count=1)

# add show state
s = s.replace(
    "  const [sendingReset, setSendingReset] = useState(false);",
    "  const [sendingReset, setSendingReset] = useState(false);\n  const [showPw, setShowPw] = useState(false);"
)

# update the password input: type + pr-10, add eye button after it
old = """                <Input
                  id="password"
                  type="password"
                  placeholder="********"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 h-11"
                  required
                />"""
new = """                <Input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  placeholder="********"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 pr-10 h-11"
                  required
                />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>"""
assert s.count(old) == 1, f"login password input found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ Login: eye toggle added")
```

NOTE: `Login.tsx` was later modified in a DIFFERENT chat (wizard redirect and set-password UI). Those changes are not recoverable from here.

#### 2.5.3 `src/pages/Register.tsx` [CONFIRMED] (screenshot shows eye)

```python
f = 'src/pages/Register.tsx'
s = open(f).read()

# 1. add Eye/EyeOff import
import re
if "Eye" not in s.split('const Register')[0] and "Eye" not in s.split('export')[0][:2000]:
    if "from 'lucide-react'" in s:
        s = re.sub(r"import \{([^}]*)\} from 'lucide-react';",
                   lambda m: f"import {{{m.group(1).rstrip()}, Eye, EyeOff }} from 'lucide-react';", s, count=1)
    else:
        s = "import { Eye, EyeOff } from 'lucide-react';\n" + s

# 2. add show states — find a useState to anchor after
# add after the first useState in the component
anchor = "  const [formData"
idx = s.find(anchor)
assert idx != -1, "formData state not found"
# insert two show-state lines before formData
s = s[:idx] + "  const [showPw, setShowPw] = useState(false);\n  const [showConfirm, setShowConfirm] = useState(false);\n" + s[idx:]

# 3. password field
old_pw = """                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="********"
                  value={formData.password}
                  onChange={handleChange}
                  className="pl-10 h-11"
                  required
                />"""
new_pw = """                <Input
                  id="password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  placeholder="********"
                  value={formData.password}
                  onChange={handleChange}
                  className="pl-10 pr-10 h-11"
                  required
                />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>"""
assert s.count(old_pw) == 1, f"password field found {s.count(old_pw)}x"
s = s.replace(old_pw, new_pw)

# 4. confirm password field
old_cf = """                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="********"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="pl-10 h-11"
                  required
                />"""
new_cf = """                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="********"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="pl-10 pr-10 h-11"
                  required
                />
                <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>"""
assert s.count(old_cf) == 1, f"confirm field found {s.count(old_cf)}x"
s = s.replace(old_cf, new_cf)
open(f,'w').write(s)
print("✓ Register: eye toggle on both password fields")
```

(Registration form `src/pages/Register.tsx` was later replaced as the live `/register` page by a wizard built in another chat. See 2.14.)

### 2.6 Skeleton loader, `src/components/dashboard/OverviewTab.tsx` (C21) [CONFIRMED]

```python
f = 'src/components/dashboard/OverviewTab.tsx'
s = open(f).read()

# add Skeleton import if missing
if "from '@/components/ui/skeleton'" not in s:
    # anchor after an existing ui import
    import re
    m = re.search(r"import \{[^}]*\} from '@/components/ui/card';", s)
    assert m, "card import not found"
    s = s[:m.end()] + "\nimport { Skeleton } from '@/components/ui/skeleton';" + s[m.end():]

# replace the Loading... text with skeleton rows
old = """              {loadingMembers ? (
                <p className="text-sm text-gray-500 text-center py-4">Loading...</p>
              ) : recentMembers.length === 0 ? ("""
new = """              {loadingMembers ? (
                <div className="space-y-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full" />
                        <div className="space-y-2">
                          <Skeleton className="h-3.5 w-32" />
                          <Skeleton className="h-3 w-40" />
                        </div>
                      </div>
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : recentMembers.length === 0 ? ("""
assert s.count(old) == 1, f"loading block found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ Recent Members skeleton added")
```

(`src/components/ui/skeleton.tsx` already existed.) Skeletons for the stats cards and `MemberList` were deliberately NOT done.

### 2.7 Tier seed and tier-key comparisons in `server/src/server.ts` (C23) [CONFIRMED]

Context: a `DEFAULT_TIERS` seed ran at every server start (`ensureDefaultTiers()`, upsert with `update: {}`) and created a tier with key `institution`, price 1000, named "Associate / Institution". That caused institutional members to be blocked at payment (eligibility compared against `'institution'`).

Patch 1, seed (cwd: project root):

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """  { tier: 'institution', name: 'Associate / Institution', price: 1000, billingPeriod: 'yearly', features: JSON.stringify(['Half price of applicable membership category','Media training institutions & journalists associations','Organisations sharing MISA Zambia values','Corporate branding','Advisory services','Partner networking events','Unlimited team member access']) },"""
new = """  { tier: 'institutional', name: 'Institutional', price: 2000, billingPeriod: 'yearly', features: JSON.stringify(['For media houses: radio, newspapers, online publishers','State-owned media houses are not eligible','Corporate branding','Advisory services','Partner networking events','Unlimited team member access']) },
  { tier: 'associate', name: 'Associate', price: 100, billingPeriod: 'yearly', features: JSON.stringify(['For media training institutions and journalists associations','Organisations sharing MISA Zambia values','Access to MISA events','Digital membership card']) },"""
assert s.count(old) == 1, f"institution seed found {s.count(old)}x"
s = s.replace(old, new)

# Also fix the student features (it wrongly says "Half price of applicable tier")
s = s.replace(
    "{ tier: 'student', name: 'Student', price: 100, billingPeriod: 'yearly', features: JSON.stringify(['Half price of applicable tier','Student networking events'",
    "{ tier: 'student', name: 'Student', price: 100, billingPeriod: 'yearly', features: JSON.stringify(['For journalism/media studies students','Must be endorsed by institution','Student networking events'"
)
open(f,'w').write(s)
print("✓ DEFAULT_TIERS fixed: institutional(2000) + associate(100), removed rogue 'institution'")
```

Patch 2, four comparisons (printed "4/4"):

```python
f = 'server/src/server.ts'
s = open(f).read()
c = 0
# Tier comparisons in assertTierAllowedForUser
for old, new in [
    ("if (user.membershipCategory === 'institutional' && tier !== 'institution') {",
     "if (user.membershipCategory === 'institutional' && tier !== 'institutional') {"),
    ("if ((user.membershipCategory === 'individual' || !user.membershipCategory) && tier === 'institution') {",
     "if ((user.membershipCategory === 'individual' || !user.membershipCategory) && tier === 'institutional') {"),
    ("    tier !== 'institution'\n  ) {",
     "    tier !== 'institutional'\n  ) {"),
    ("      institution: sumGroup(tierGroups, 'membershipTier', 'institution')",
     "      institution: sumGroup(tierGroups, 'membershipTier', 'institutional')"),
]:
    if old in s:
        s = s.replace(old, new, 1); c += 1
    else:
        print(f"  ⚠ not matched: {old[:60]}")
open(f,'w').write(s)
print(f"✓ {c}/4 tier-key comparisons fixed to 'institutional'")
```

Both were followed by `cd server && npm run build` (clean) and `pm2 restart misa-server`; a post-restart `SELECT tier, name, price, isActive FROM membershipconfig` showed exactly six tiers and no `institution` row.


### 2.8 Admin-reported fixes: KYC sync, profile save, under-review (C25) [CONFIRMED]

Ordering note: the compaction summary at the top of this chat says some of these (KYC sync, profile-save error propagation, whitelisted PUT) were already done in an earlier session. The visible chat shows them being written and the guard `if 'Sync submitted KYC details...' in s` printed "✓ Fix A", meaning they were NOT present at that time. This file follows the visible chat. See section 7.

#### 2.8.1 `server/src/server.ts`, Fix A: copy KYC data onto the user record at submission (inside `POST /api/applications`)

```python
f = 'server/src/server.ts'
s = open(f).read()

if 'Sync submitted KYC details onto the user record' in s:
    print("• already applied")
else:
    # Find the POST /api/applications route's res.json / create, and sync user after creation.
    # Anchor on the application create's completion — find "await logAction" inside that route
    # Safer: anchor on the unique description used in that route's audit log
    anchor = "      description: `New ${membershipCategory} ${membershipTier} membership application submitted`,"
    assert s.count(anchor) == 1, f"apps audit anchor found {s.count(anchor)}x"

    # We insert BEFORE the logAction block: find the start of that logAction call
    idx = s.find(anchor)
    # walk back to the "await logAction({" that precedes it
    la = s.rfind("    await logAction({", 0, idx)
    assert la != -1, "logAction start not found"

    sync = '''    // Sync submitted KYC details onto the user record so the member's profile and the
    // admin's member view show the data immediately (previously only copied on approval).
    try {
      const requester = (req as any).user;
      const syncUserId = requester?.id;
      if (syncUserId) {
        const b = req.body as Record<string, any>;
        const userFields: Record<string, any> = {};
        const copy = (k: string, v: any) => { if (v !== undefined && v !== null && v !== '') userFields[k] = v; };
        copy('phone', b.phone);
        copy('gender', b.gender);
        copy('nrcNumber', b.nrcNumber);
        if (b.dateOfBirth) userFields.dateOfBirth = new Date(b.dateOfBirth);
        copy('employmentStatus', b.employmentStatus);
        copy('currentEmployer', b.currentEmployer);
        copy('employerAddress', b.employerAddress);
        copy('jobTitle', b.jobTitle);
        copy('dutyStation', b.dutyStation);
        copy('areasOfSpecialization', b.areasOfSpecialization);
        copy('professionalQualifications', b.professionalQualifications);
        copy('supervisorName', b.supervisorName);
        copy('supervisorPosition', b.supervisorPosition);
        copy('supervisorPhone', b.supervisorPhone);
        copy('supervisorEmail', b.supervisorEmail);
        copy('emergencyContactName', b.emergencyContactName);
        copy('emergencyContactPhone', b.emergencyContactPhone);
        copy('preferredCommunication', b.preferredCommunication);
        // institutional
        copy('organization', b.organization);
        copy('organizationType', b.organizationType);
        copy('ownership', b.ownership);
        copy('address', b.location || b.postalAddress);
        copy('city', b.location);
        copy('contactPerson', b.contactPerson);
        copy('website', b.website);
        if (Object.keys(userFields).length) {
          await prisma.user.update({ where: { id: syncUserId }, data: userFields });
        }
      }
    } catch (syncErr) {
      console.error('[applications] user profile sync failed (non-blocking):', syncErr);
    }

'''
    s = s[:la] + sync + s[la:]
    open(f,'w').write(s)
    print("✓ Fix A: KYC data now syncs to user record on submission")
```

The build was clean afterwards, so every key in that `copy(...)` list exists as a `user` column.

#### 2.8.2 `src/services/memberService.ts`, B1: stop swallowing profile-save errors

```python
f = 'src/services/memberService.ts'
s = open(f).read()
old = """  async updateMemberProfile(userId: string, updates: Partial<User>): Promise<User | null> {
    try {
      return await fetchJson(`${API_BASE}/members/${userId}`, {
        method: 'PUT',
        body: JSON.stringify(updates),
      });
    } catch {
      return null;
    }
  }"""
new = """  async updateMemberProfile(userId: string, updates: Partial<User>): Promise<User> {
    // Let errors propagate so the UI can show a real failure instead of a false success.
    return await fetchJson(`${API_BASE}/members/${userId}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  }"""
assert s.count(old) == 1, f"updateMemberProfile found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ B1: updateMemberProfile no longer swallows errors")
```

#### 2.8.3 `server/src/server.ts`, B2: whitelist for `PUT /api/members/:id`

Base route (replaced):

```ts
app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
```

Script:

```python
f = 'server/src/server.ts'
s = open(f).read()
old = """app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: req.body
    });
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});"""
new = """// Fields a user (or admin) may update on a profile. Anything else in the body is ignored,
// so stray keys (id, createdAt, role, relations) can't make the whole update fail.
const EDITABLE_USER_FIELDS = [
  'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',
  'organization', 'jobTitle', 'gender', 'nrcNumber', 'employmentStatus',
  'currentEmployer', 'employerAddress', 'areasOfSpecialization',
  'professionalQualifications', 'supervisorName', 'supervisorPosition',
  'supervisorPhone', 'supervisorEmail', 'emergencyContactName',
  'emergencyContactPhone', 'preferredCommunication', 'avatar', 'registrationStatus',
] as const;

app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    for (const key of EDITABLE_USER_FIELDS) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    if (body.dateOfBirth) data.dateOfBirth = new Date(String(body.dateOfBirth));
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No editable fields supplied' });
    }
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data,
    });
    res.json(updated);
  } catch (err) {
    console.error('PUT /api/members/:id failed:', err);
    res.status(500).json({ error: String(err) });
  }
});"""
assert s.count(old) == 1, f"PUT members route found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ B2: PUT /api/members/:id whitelists editable fields + logs failures")
```

This route is modified again by 2.9, 2.10 and 2.11. The final assembled version is given in 2.10.

#### 2.8.4 `src/components/RegistrationApproval.tsx`, C1: toast on Review

Base `handleReview`:

```tsx
  const handleReview = async (application: any) => {
    setSelectedApplication(application);
    // Opening a 'submitted' application to review moves it to Under Review.
    if (application.status === 'submitted') {
      try {
        await memberService.updateRegistrationApplication(application.id, { status: 'under_review' });
        loadApplications();
      } catch {
        /* non-blocking — panel still opens */
      }
    }
  };
```

Script:

```python
f = 'src/components/RegistrationApproval.tsx'
s = open(f).read()

old = """  const handleReview = async (application: any) => {
    setSelectedApplication(application);
    // Opening a 'submitted' application to review moves it to Under Review.
    if (application.status === 'submitted') {
      try {
        await memberService.updateRegistrationApplication(application.id, { status: 'under_review' });
        loadApplications();
      } catch {
        /* non-blocking — panel still opens */
      }
    }
  };"""
new = """  const handleReview = async (application: any) => {
    setSelectedApplication(application);
    // Opening a 'submitted' application to review moves it to Under Review.
    if (application.status === 'submitted') {
      try {
        await memberService.updateRegistrationApplication(application.id, { status: 'under_review' });
        toast({
          title: 'Application Under Review',
          description: `${application.firstName} ${application.lastName}'s application has been moved to Under Review and the applicant has been notified.`,
        });
        loadApplications();
      } catch {
        toast({
          title: 'Could not update status',
          description: 'The application opened, but its status could not be set to Under Review.',
          variant: 'destructive',
        });
      }
    }
  };"""
assert s.count(old) == 1, f"handleReview found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ C1: Review shows a toast")
```

#### 2.8.5 `server/src/server.ts`, C2: new route `POST /api/applications/:id/under-review`

```python
f = 'server/src/server.ts'
s = open(f).read()

if "/api/applications/:id/under-review" in s:
    print("• route exists")
else:
    anchor = "app.post('/api/applications/:id/request-info', requireAdmin, async (req, res) => {"
    assert s.count(anchor) == 1
    route = '''// Admin opens an application to review it: set under_review, sync the user, notify them.
app.post('/api/applications/:id/under-review', requireAdmin, async (req, res) => {
  try {
    const application = await prisma.registrationapplication.update({
      where: { id: req.params.id },
      data: { status: 'under_review', reviewedAt: new Date() },
    });
    if (application.userId) {
      await prisma.user.update({
        where: { id: application.userId },
        data: { registrationStatus: 'under_review' },
      });
    }
    if (application.email) {
      const e = applicationUnderReviewEmail(`${application.firstName} ${application.lastName}`);
      sendEmail(application.email, e.subject, e.html).catch(() => {});
    }
    res.json(application);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

'''
    s = s.replace(anchor, route + anchor, 1)
    # import the new template
    s = s.replace(
        "paymentReceiptEmail, passwordResetEmail, announcementEmail } from './emailTemplates';",
        "paymentReceiptEmail, passwordResetEmail, announcementEmail, applicationUnderReviewEmail } from './emailTemplates';"
    )
    open(f,'w').write(s)
    print("✓ C2: under-review route added (syncs user + emails member)")
```

This depends on an existing route `POST /api/applications/:id/request-info` (anchor) and fields `registrationapplication.reviewedAt` (base, not in this chat).

#### 2.8.6 `server/src/emailTemplates.ts`, new template `applicationUnderReviewEmail`

```bash
cat >> /home/misamembership/htdocs/misamembership.online/server/src/emailTemplates.ts << 'TSEOF'

export const applicationUnderReviewEmail = (name: string) => ({
  subject: 'Your MISA Zambia application is under review',
  html: shell(
    'Your application is being reviewed',
    `<p>Dear ${name},</p>
     <p>Your membership application has been received and is now <strong>under review</strong> by the MISA Zambia Secretariat.</p>
     <p>We'll let you know as soon as a decision is made. You can check your status anytime on your dashboard.</p>`,
    { label: 'View my application', url: process.env.APP_BASE_URL || 'https://misamembership.online' }
  ),
});
TSEOF
```

#### 2.8.7 Frontend wiring for under-review, C3 and C4

C3, `RegistrationApproval.tsx`:

```python
f = 'src/components/RegistrationApproval.tsx'
s = open(f).read()
s = s.replace(
    "await memberService.updateRegistrationApplication(application.id, { status: 'under_review' });",
    "await memberService.setApplicationUnderReview(application.id);"
)
open(f,'w').write(s)
print("✓ C3: frontend calls the dedicated route")
```

C4, `src/services/memberService.ts` (new method, inserted before `async requestAdditionalInfo(`; remember the file is a class, methods have no commas):

```python
f = '/home/misamembership/htdocs/misamembership.online/src/services/memberService.ts'
s = open(f).read()
if 'setApplicationUnderReview' not in s:
    anchor = "  async requestAdditionalInfo("
    s = s.replace(anchor, """  async setApplicationUnderReview(id: string): Promise<RegistrationApplication | null> {
    return fetchJson(`${API_BASE}/applications/${id}/under-review`, { method: 'POST' });
  }

""" + anchor, 1)
    open(f,'w').write(s)
    print("✓ C4: service method added")
```

### 2.9 `PUT /api/members/:id` ownership check (C26) [CONFIRMED]

An earlier draft of this script ([NOT RUN]) assumed different anchor text. The version below is the one you ran:

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    for (const key of EDITABLE_USER_FIELDS) {
      if (body[key] !== undefined) data[key] = body[key];
    }"""
new = """app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    // Ownership: you may edit your own profile; admins may edit anyone's.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const isAdmin = requester?.role === 'admin';
    if (!isAdmin && requester?.id !== req.params.id) {
      return res.status(403).json({ error: 'You can only update your own profile' });
    }
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    for (const key of EDITABLE_USER_FIELDS) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    // registrationStatus is admin-controlled. A member may only move their own
    // record to 'submitted' (the KYC form does this after creating an application).
    if (!isAdmin) {
      if (data.registrationStatus !== undefined && data.registrationStatus !== 'submitted') {
        delete data.registrationStatus;
      }
    }"""
assert s.count(old) == 1, f"PUT route found {s.count(old)}x"
s = s.replace(old, new)
open(f,'w').write(s)
print("✓ ownership enforced; members may only self-set 'submitted'")
```

### 2.10 `PUT /api/members/:id` admin-only fields and server-side `updatedAt` (C27) [CONFIRMED]

Reason: the admin "Change Member Status" dialog sends `membershipStatus` and `updatedAt`; the whitelist stripped both, the route returned 400 "No editable fields supplied", and the UI showed "Failed to update member status" even though a separate lifecycle call had already changed the status.

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """    // registrationStatus is admin-controlled. A member may only move their own
    // record to 'submitted' (the KYC form does this after creating an application).
    if (!isAdmin) {
      if (data.registrationStatus !== undefined && data.registrationStatus !== 'submitted') {
        delete data.registrationStatus;
      }
    }"""
new = """    // registrationStatus is admin-controlled. A member may only move their own
    // record to 'submitted' (the KYC form does this after creating an application).
    if (!isAdmin) {
      if (data.registrationStatus !== undefined && data.registrationStatus !== 'submitted') {
        delete data.registrationStatus;
      }
    }
    // Admin-only fields: membership state, tier and the associate discount flag.
    // A member must never be able to activate themselves or change their own tier.
    if (isAdmin) {
      for (const key of ['membershipStatus', 'membershipTier', 'membershipCategory', 'isAssociate'] as const) {
        if (body[key] !== undefined) data[key] = body[key];
      }
    }
    // `updatedAt` is maintained by the server, never taken from the client.
    data.updatedAt = new Date();"""
assert s.count(old) == 1, f"anchor found {s.count(old)}x"
s = s.replace(old, new)

# data is never empty now (updatedAt always set), so guard on the meaningful keys only
old2 = """    if (Object.keys(data).length === 0) {
      return res.status(400).json({ error: 'No editable fields supplied' });
    }"""
new2 = """    if (Object.keys(data).filter((k) => k !== 'updatedAt').length === 0) {
      return res.status(400).json({ error: 'No editable fields supplied' });
    }"""
assert s.count(old2) == 1, "empty-data guard not found"
s = s.replace(old2, new2)
open(f,'w').write(s)
print("✓ admin-only status/tier fields allowed; updatedAt server-side")
```

Backed up first (`live_<timestamp>.sql`), then `cd server && npm run build` (clean) and `pm2 restart misa-server`.

#### Assembled final route (NOT pasted from the server; built by applying 2.8.3, 2.9, 2.10 and the province patch 2.11.7 in order)

```ts
// Fields a user (or admin) may update on a profile. Anything else in the body is ignored,
// so stray keys (id, createdAt, role, relations) can't make the whole update fail.
const EDITABLE_USER_FIELDS = [
  'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',
  'province', 'district',
  'organization', 'jobTitle', 'gender', 'nrcNumber', 'employmentStatus',
  'currentEmployer', 'employerAddress', 'areasOfSpecialization',
  'professionalQualifications', 'supervisorName', 'supervisorPosition',
  'supervisorPhone', 'supervisorEmail', 'emergencyContactName',
  'emergencyContactPhone', 'preferredCommunication', 'avatar', 'registrationStatus',
] as const;

app.put('/api/members/:id', authenticateToken, async (req, res) => {
  try {
    // Ownership: you may edit your own profile; admins may edit anyone's.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const requester = (req as any).user;
    const isAdmin = requester?.role === 'admin';
    if (!isAdmin && requester?.id !== req.params.id) {
      return res.status(403).json({ error: 'You can only update your own profile' });
    }
    const body = req.body as Record<string, unknown>;
    const data: Record<string, unknown> = {};
    for (const key of EDITABLE_USER_FIELDS) {
      if (body[key] !== undefined) data[key] = body[key];
    }
    // registrationStatus is admin-controlled. A member may only move their own
    // record to 'submitted' (the KYC form does this after creating an application).
    if (!isAdmin) {
      if (data.registrationStatus !== undefined && data.registrationStatus !== 'submitted') {
        delete data.registrationStatus;
      }
    }
    // Admin-only fields: membership state, tier and the associate discount flag.
    // A member must never be able to activate themselves or change their own tier.
    if (isAdmin) {
      for (const key of ['membershipStatus', 'membershipTier', 'membershipCategory', 'isAssociate'] as const) {
        if (body[key] !== undefined) data[key] = body[key];
      }
    }
    // `updatedAt` is maintained by the server, never taken from the client.
    data.updatedAt = new Date();
    if (body.dateOfBirth) data.dateOfBirth = new Date(String(body.dateOfBirth));
    if (Object.keys(data).filter((k) => k !== 'updatedAt').length === 0) {
      return res.status(400).json({ error: 'No editable fields supplied' });
    }
    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data,
    });
    res.json(updated);
  } catch (err) {
    console.error('PUT /api/members/:id failed:', err);
    res.status(500).json({ error: String(err) });
  }
});
```


### 2.11 Province / District feature (C29), 2026-07-10 onward

Requirement (from MISA): Province and District required on the KYC form for all three categories (Individual, Student, Institutional), editable later on the profile by the member or an admin, shown in Analytics as a breakdown, and filterable/exportable in the member directory.

Backup first [CONFIRMED]:

```bash
cd /home/misamembership/htdocs/misamembership.online/server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
mysqldump --no-tablespaces -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > /home/misamembership/db-backups/pre-province_$(date +%Y%m%d_%H%M%S).sql && echo "✓ backup saved"
unset DBPASS
```

Old dev backups were then deleted (kept: `pre-province_20260710_091622.sql`, `live_20260710_073436.sql`, `PRE-WIPE-FINAL_20260709_063020.sql`, `PRE-WIPE_20260704_065519.sql`):

```bash
cd /home/misamembership/db-backups
rm -v misamdb_2026-07-08T09-28-45-804Z.sql \
      misamdb_20260708_072742.sql \
      misamdb_2026-07-08T07-17-35-356Z.sql \
      misamdb_2026-07-06T18-12-46-920Z.sql \
      misamdb_20260705_043645.sql \
      misamdb_2026-07-03T13-41-27-656Z.sql \
      misamdb_20260703_130801.sql \
      misamdb_20260703_105103.sql
```

#### 2.11.1 `server/prisma/schema.prisma`: add `province` and `district` to two models [CONFIRMED] (cwd: `server`)

Adds two nullable `String?` fields right after the `city String?` line in BOTH `model user` and `model registrationapplication`. Verified result (grep): lines `province String?` and `district String?` follow `city String?` twice.

```python
f = 'prisma/schema.prisma'
lines = open(f).readlines()

if any('province' in l.lower() for l in lines):
    print("• province already present — stopping")
else:
    added = 0
    out = []
    for l in lines:
        out.append(l)
        # add province/district right after each `city` line (user + registrationapplication)
        if l.strip().startswith('city') and 'String?' in l:
            indent = l[:len(l) - len(l.lstrip())]
            pad = len('city') 
            out.append(f"{indent}province{' ' * (l.index('String') - len(indent) - len('province'))}String?\n")
            out.append(f"{indent}district{' ' * (l.index('String') - len(indent) - len('district'))}String?\n")
            added += 1
    assert added == 2, f"expected 2 city fields, found {added}"
    open(f, 'w').writelines(out)
    print(f"✓ province + district added to {added} models")
```

Then:

```bash
cd /home/misamembership/htdocs/misamembership.online/server
npx prisma db push
```

Result: "Your database is now in sync with your Prisma schema." Columns verified: `user.province varchar(191) NULL`, `user.district varchar(191) NULL`. Existing rows got NULL (77 members, 28 applications at the time).

#### 2.11.2 `src/constants/zambia.ts` (new file) [CONFIRMED]

First version [FAILED]: used single-quoted strings; `Shiwa Ng'andu` broke the build ("Expected ] but found andu"). The working script uses `json.dumps` so strings are double-quoted. Run from the project root; it asserts exactly 10 provinces and 116 districts.

```python
data = {
    "Central": ["Chibombo","Chisamba","Chitambo","Itezhi-tezhi","Kabwe","Kapiri Mposhi","Luano","Mkushi","Mumbwa","Ngabwe","Serenje"],
    "Copperbelt": ["Chililabombwe","Chingola","Kalulushi","Kitwe","Luanshya","Lufwanyama","Masaiti","Mpongwe","Mufulira","Ndola"],
    "Eastern": ["Chadiza","Chasefu","Chipangali","Chipata","Kasenengwa","Katete","Lumezi","Lundazi","Lusangazi","Mambwe","Nyimba","Petauke","Sinda","Vubwi"],
    "Luapula": ["Chembe","Chiengi","Chifunabuli","Chipili","Kawambwa","Lunga","Mansa","Milenge","Mwansabombwe","Mwense","Nchelenge","Samfya"],
    "Lusaka": ["Chilanga","Chirundu","Chongwe","Kafue","Luangwa","Lusaka","Rufunsa","Shibuyunji"],
    "Muchinga": ["Chama","Chinsali","Isoka","Kanchibiya","Lavushimanda","Mafinga","Mpika","Nakonde","Shiwa Ng'andu"],
    "Northern": ["Chilubi","Kaputa","Kasama","Lunte","Lupososhi","Luwingu","Mbala","Mporokoso","Mpulungu","Mungwi","Nsama","Senga Hill"],
    "North-Western": ["Chavuma","Ikelenge","Kabompo","Kalumbila","Kasempa","Manyinga","Mufumbwe","Mushindamo","Mwinilunga","Solwezi","Zambezi"],
    "Southern": ["Chikankata","Choma","Gwembe","Kalomo","Kazungula","Livingstone","Mazabuka","Monze","Namwala","Pemba","Siavonga","Sinazongwe","Zimba"],
    "Western": ["Kalabo","Kaoma","Limulunga","Luampa","Lukulu","Mitete","Mongu","Mulobezi","Mwandi","Nalolo","Nkeyema","Senanga","Sesheke","Shangombo","Sikongo","Sioma"],
}

total = sum(len(v) for v in data.values())
assert len(data) == 10 and total == 116, f"{len(data)} provinces / {total} districts"

# Double quotes: district names contain apostrophes (Shiwa Ng'andu).
import json
lines = [
    "// Zambia's 10 provinces and 116 districts.",
    "// Single source of truth: used by the KYC forms, the member profile and analytics filters.",
    "// If a new district is gazetted, add it here and it appears everywhere.",
    "",
    "export const ZAMBIA_DISTRICTS: Record<string, string[]> = {",
]
for prov, districts in data.items():
    items = ", ".join(json.dumps(d) for d in districts)   # json.dumps → double-quoted, escapes correctly
    lines.append(f"  {json.dumps(prov)}: [{items}],")
lines += [
    "};",
    "",
    "export const ZAMBIA_PROVINCES = Object.keys(ZAMBIA_DISTRICTS);",
    "",
    "export const districtsFor = (province?: string | null): string[] =>",
    "  (province && ZAMBIA_DISTRICTS[province]) || [];",
    "",
]
open('src/constants/zambia.ts','w').write("\n".join(lines))
print(f"✓ rewritten with double quotes — {len(data)} provinces, {total} districts")
```

(`mkdir -p src/constants` was run first.) Exports: `ZAMBIA_DISTRICTS`, `ZAMBIA_PROVINCES`, `districtsFor`.

#### 2.11.3 `src/components/KycApplicationForm.tsx` (BASE not in this chat) [CONFIRMED]

Five scripts, run in this order from the project root.

(1) State and import:

```python
f = 'src/components/KycApplicationForm.tsx'
s = open(f).read()

if 'province' in s:
    print("• already present — stopping")
else:
    # 1. import the constants
    anchor = "import { Upload, FileText, Trash2, CheckCircle, Loader2, ClipboardList } from 'lucide-react';"
    assert s.count(anchor) == 1, "lucide import not found"
    s = s.replace(anchor, anchor + "\nimport { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';")

    # 2. indForm state
    a2 = "  const [indForm, setIndForm] = useState({\n    gender: '',"
    assert s.count(a2) == 1, "indForm anchor not found"
    s = s.replace(a2, "  const [indForm, setIndForm] = useState({\n    province: '',\n    district: '',\n    gender: '',")

    # 3. instForm state
    a3 = "  const [instForm, setInstForm] = useState({\n    organization: user.organization || '',"
    assert s.count(a3) == 1, "instForm anchor not found"
    s = s.replace(a3, "  const [instForm, setInstForm] = useState({\n    province: '',\n    district: '',\n    organization: user.organization || '',")

    open(f,'w').write(s)
    print("✓ province/district added to both form states + constants imported")
```

(2) Required validation:

```python
f = 'src/components/KycApplicationForm.tsx'
s = open(f).read()

old = """    if (!isInstitutional && !indForm.consentDataProcessing) {
      toast.error('You must consent to data processing to submit your application.');
      return;
    }"""
new = """    // Province and district are required for every category (used for regional reporting).
    const loc = isInstitutional ? instForm : indForm;
    if (!loc.province || !loc.district) {
      toast.error('Please select your province and district.');
      return;
    }
    if (!isInstitutional && !indForm.consentDataProcessing) {
      toast.error('You must consent to data processing to submit your application.');
      return;
    }"""
assert s.count(old) == 1, f"consent check found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ province/district required before submit")
```

(3) Payload:

```python
f = 'src/components/KycApplicationForm.tsx'
s = open(f).read()

# institutional branch
s = s.replace(
    "        ...(isInstitutional ? {\n          organization: instForm.organization,",
    "        ...(isInstitutional ? {\n          province: instForm.province,\n          district: instForm.district,\n          organization: instForm.organization,",
    1
)
# individual branch
s = s.replace(
    "        } : {\n          gender: indForm.gender,",
    "        } : {\n          province: indForm.province,\n          district: indForm.district,\n          gender: indForm.gender,",
    1
)
open(f,'w').write(s)
c = s.count('province: ind') + s.count('province: inst')
print(f"✓ province/district added to payload ({c} branches)")
```

(4) Institutional Province/District selects (inserted right after the "Location (City/Town)" field):

```python
f = 'src/components/KycApplicationForm.tsx'
s = open(f).read()

if 'ZAMBIA_PROVINCES.map' in s:
    print("• selects already present")
else:
    old = """                  <Label>Location (City/Town) <span className="text-red-500">*</span></Label>
                  <Input required value={instForm.location} onChange={e => setInstForm(p => ({ ...p, location: e.target.value }))} />"""
    new = """                  <Label>Location (City/Town) <span className="text-red-500">*</span></Label>
                  <Input required value={instForm.location} onChange={e => setInstForm(p => ({ ...p, location: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Province <span className="text-red-500">*</span></Label>
                  <Select
                    value={instForm.province}
                    onValueChange={v => setInstForm(p => ({ ...p, province: v, district: '' }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                    <SelectContent>
                      {ZAMBIA_PROVINCES.map(pv => (
                        <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>District <span className="text-red-500">*</span></Label>
                  <Select
                    value={instForm.district}
                    onValueChange={v => setInstForm(p => ({ ...p, district: v }))}
                    disabled={!instForm.province}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={instForm.province ? 'Select district' : 'Select a province first'} />
                    </SelectTrigger>
                    <SelectContent>
                      {districtsFor(instForm.province).map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>"""
    assert s.count(old) == 1, f"institutional location found {s.count(old)}x"
    open(f,'w').write(s.replace(old, new))
    print("✓ institutional province/district selects added")
```

(5) Individual and Student selects (inserted after Date of Birth). This also covers Student because Individual and Student share `indForm`. Note the guard line is odd but harmless; it printed "✓ individual/student ..." when run.

```python
f = 'src/components/KycApplicationForm.tsx'
s = open(f).read()

if 'indForm.province' in s and 'ZAMBIA_PROVINCES.map' in s.split('indForm.province')[0]:
    print("• individual selects already present")
else:
    old = """                  <Label>Date of Birth <span className="text-red-500">*</span></Label>
                  <Input type="date" required value={indForm.dateOfBirth} onChange={e => setIndForm(p => ({ ...p, dateOfBirth: e.target.value }))} />"""
    new = """                  <Label>Date of Birth <span className="text-red-500">*</span></Label>
                  <Input type="date" required value={indForm.dateOfBirth} onChange={e => setIndForm(p => ({ ...p, dateOfBirth: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label>Province <span className="text-red-500">*</span></Label>
                  <Select
                    value={indForm.province}
                    onValueChange={v => setIndForm(p => ({ ...p, province: v, district: '' }))}
                  >
                    <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                    <SelectContent>
                      {ZAMBIA_PROVINCES.map(pv => (
                        <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>District (currently based) <span className="text-red-500">*</span></Label>
                  <Select
                    value={indForm.district}
                    onValueChange={v => setIndForm(p => ({ ...p, district: v }))}
                    disabled={!indForm.province}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={indForm.province ? 'Select district' : 'Select a province first'} />
                    </SelectTrigger>
                    <SelectContent>
                      {districtsFor(indForm.province).map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>"""
    assert s.count(old) == 1, f"DOB block found {s.count(old)}x"
    open(f,'w').write(s.replace(old, new))
    print("✓ individual/student province/district selects added")
```

#### 2.11.4 `src/components/MemberProfile.tsx` (BASE not in this chat) [CONFIRMED]

(1) formData and import:

```python
f = 'src/components/MemberProfile.tsx'
s = open(f).read()

if 'formData.province' in s:
    print("• already present")
else:
    # 1. import constants
    a1 = "import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';"
    assert s.count(a1) == 1
    s = s.replace(a1, a1 + "\nimport { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';")

    # 2. load into formData
    a2 = """          city: resolvedUser.city || '',
          country: resolvedUser.country || '',"""
    assert s.count(a2) == 1, "formData city/country not found"
    s = s.replace(a2, """          city: resolvedUser.city || '',
          province: resolvedUser.province || '',
          district: resolvedUser.district || '',
          country: resolvedUser.country || '',""")

    open(f,'w').write(s)
    print("✓ province/district in formData + constants imported")
```

(2) Selects, inserted before the `grid md:grid-cols-3` City/Country row:

```python
f = 'src/components/MemberProfile.tsx'
s = open(f).read()

if 'ZAMBIA_PROVINCES.map' in s:
    print("• selects already present")
else:
    anchor = """                  <div className="grid md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label>City</Label>"""
    assert s.count(anchor) == 1, "city grid not found"

    block = """                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Province</Label>
                      {isEditing ? (
                        <Select
                          value={formData.province}
                          onValueChange={(v) => setFormData({ ...formData, province: v, district: '' })}
                        >
                          <SelectTrigger><SelectValue placeholder="Select province" /></SelectTrigger>
                          <SelectContent>
                            {ZAMBIA_PROVINCES.map((pv) => (
                              <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-gray-900 font-medium">{user.province || 'Not provided'}</p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label>District (currently based)</Label>
                      {isEditing ? (
                        <Select
                          value={formData.district}
                          onValueChange={(v) => setFormData({ ...formData, district: v })}
                          disabled={!formData.province}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder={formData.province ? 'Select district' : 'Select a province first'} />
                          </SelectTrigger>
                          <SelectContent>
                            {districtsFor(formData.province).map((d) => (
                              <SelectItem key={d} value={d}>{d}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="text-gray-900 font-medium">{user.district || 'Not provided'}</p>
                      )}
                    </div>
                  </div>
"""
    s = s.replace(anchor, block + anchor, 1)
    open(f,'w').write(s)
    print("✓ province/district selects added to profile")
```

#### 2.11.7 `server/src/server.ts`: sync province/district on KYC submit and allow them on profile PUT [CONFIRMED]

(Numbered 2.11.7 because section 2.10 refers to it.)

```python
f = 'server/src/server.ts'
s = open(f).read()

# 1. KYC → user sync (added yesterday)
old = """        copy('preferredCommunication', b.preferredCommunication);
        // institutional"""
new = """        copy('preferredCommunication', b.preferredCommunication);
        copy('province', b.province);
        copy('district', b.district);
        // institutional"""
assert s.count(old) == 1, "sync block not found"
s = s.replace(old, new)

# 2. profile PUT whitelist
old2 = """  'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',"""
new2 = """  'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',
  'province', 'district',"""
assert s.count(old2) == 1, "whitelist not found"
s = s.replace(old2, new2)

open(f,'w').write(s)
print("✓ province/district: synced on submit + editable on profile")
```


#### 2.11.5 `server/src/server.ts`: `/api/stats` province breakdown [CONFIRMED]

Five patches, applied in this order (cwd: project root). Patch (1) to (4) were later overridden by (5) for the `byProvince` block; apply all five to land in the same state.

(1) Add a province grouping to the stats query and destructure it:

```python
f = 'server/src/server.ts'
s = open(f).read()

if "by: ['province']" in s:
    print("• already present")
else:
    old = """      prisma.user.groupBy({ by: ['membershipCategory'], _count: { _all: true } }),"""
    new = """      prisma.user.groupBy({ by: ['membershipCategory'], _count: { _all: true } }),
      prisma.user.groupBy({ by: ['province'], _count: { _all: true }, where: { role: { not: 'admin' } } }),"""
    assert s.count(old) == 1, "categoryGroups line not found"
    s = s.replace(old, new)

    old2 = """      categoryGroups,
      applicationStatusGroups,"""
    new2 = """      categoryGroups,
      provinceGroups,
      applicationStatusGroups,"""
    assert s.count(old2) == 1, "destructure not found"
    s = s.replace(old2, new2)
    open(f,'w').write(s)
    print("✓ province grouping added to stats query")
```

(2) Group by province and status; first `byProvince` block (superseded in part by (5)):

```python
f = 'server/src/server.ts'
s = open(f).read()

# 1. Swap the simple grouping for province + status
old = "      prisma.user.groupBy({ by: ['province'], _count: { _all: true }, where: { role: { not: 'admin' } } }),"
new = "      prisma.user.groupBy({ by: ['province', 'membershipStatus'], _count: { _all: true }, where: { role: { not: 'admin' } } }),"
assert s.count(old) == 1, "province groupBy not found"
s = s.replace(old, new)

# 2. Build byProvince after byStatus
old2 = """    const pendingApprovals = sumGroupsIn("""
new2 = """    // Members per province: active (verified, paid) vs total registered.
    // Members without a province appear as 'Not specified' — that's the backfill queue.
    const provinceMap = new Map<string, { province: string; active: number; total: number }>();
    for (const g of provinceGroups) {
      const key = g.province || 'Not specified';
      const row = provinceMap.get(key) || { province: key, active: 0, total: 0 };
      const n = g._count._all;
      row.total += n;
      if (normalize(g.membershipStatus) === 'active') row.active += n;
      provinceMap.set(key, row);
    }
    const byProvince = Array.from(provinceMap.values()).sort((a, b) => {
      if (a.province === 'Not specified') return 1;
      if (b.province === 'Not specified') return -1;
      return b.total - a.total || a.province.localeCompare(b.province);
    });

    const pendingApprovals = sumGroupsIn("""
assert s.count(old2) == 1, "pendingApprovals anchor not found"
s = s.replace(old2, new2)
open(f,'w').write(s)
print("✓ byProvince computed (active vs total, 'Not specified' last)")
```

(3) Count only approved applicants:

```python
f = 'server/src/server.ts'
s = open(f).read()

old = "      prisma.user.groupBy({ by: ['province', 'membershipStatus'], _count: { _all: true }, where: { role: { not: 'admin' } } }),"
new = "      prisma.user.groupBy({ by: ['province', 'membershipStatus'], _count: { _all: true }, where: { role: { not: 'admin' }, registrationStatus: 'approved' } }),"
assert s.count(old) == 1, "province groupBy not found"
s = s.replace(old, new)

# clarify the comment to match
s = s.replace(
    "    // Members per province: active (verified, paid) vs total registered.\n    // Members without a province appear as 'Not specified' — that's the backfill queue.",
    "    // Members per province, counting only APPROVED applicants.\n    // 'active' = approved and paid; 'total' = all approved (paid or awaiting payment).\n    // Approved members without a province appear as 'Not specified' — the backfill queue."
)
open(f,'w').write(s)
print("✓ byProvince now counts approved applicants only")
```

(4) Put `byProvince` into the response payload (inserted after the `byTier,` line, which appeared once):

```python
f = 'server/src/server.ts'
s = open(f).read()
if 'byProvince,' in s:
    print("• already in payload")
else:
    old = "      byTier,"
    assert s.count(old) == 1, f"byTier found {s.count(old)}x"
    s = s.replace(old, "      byTier,\n      byProvince,")
    open(f,'w').write(s)
    print("✓ byProvince added to /api/stats response")
```

(5) FINAL: group by province and district, rebuild `byProvince` with districts, add `approvedTotal`:

```python
f = 'server/src/server.ts'
s = open(f).read()

# 1. group by province + district (drop membershipStatus — we no longer split paid/unpaid)
old = "      prisma.user.groupBy({ by: ['province', 'membershipStatus'], _count: { _all: true }, where: { role: { not: 'admin' }, registrationStatus: 'approved' } }),"
new = "      prisma.user.groupBy({ by: ['province', 'district'], _count: { _all: true }, where: { role: { not: 'admin' }, registrationStatus: 'approved' } }),"
assert s.count(old) == 1, "province groupBy not found"
s = s.replace(old, new)

# 2. rebuild byProvince: total per province, plus its districts
import re
start = s.find("    // Members per province, counting only APPROVED applicants.")
end = s.find("    const pendingApprovals = sumGroupsIn(")
assert start != -1 and end != -1, "byProvince block not found"

new_block = '''    // Approved members per province, with a district breakdown inside each.
    // Members without a province appear as 'Not specified' — the backfill queue.
    const provinceMap = new Map<string, { province: string; total: number; districts: { district: string; total: number }[] }>();
    for (const g of provinceGroups) {
      const pKey = g.province || 'Not specified';
      const dKey = g.district || 'Not specified';
      const n = g._count._all;
      const row = provinceMap.get(pKey) || { province: pKey, total: 0, districts: [] };
      row.total += n;
      const existing = row.districts.find((d) => d.district === dKey);
      if (existing) existing.total += n;
      else row.districts.push({ district: dKey, total: n });
      provinceMap.set(pKey, row);
    }
    const byProvince = Array.from(provinceMap.values())
      .map((row) => ({
        ...row,
        districts: row.districts.sort((a, b) => b.total - a.total || a.district.localeCompare(b.district)),
      }))
      .sort((a, b) => {
        if (a.province === 'Not specified') return 1;
        if (b.province === 'Not specified') return -1;
        return b.total - a.total || a.province.localeCompare(b.province);
      });
    const approvedTotal = byProvince.reduce((sum, r) => sum + r.total, 0);

'''
s = s[:start] + new_block + s[end:]

# 3. include approvedTotal in the response
s = s.replace("      byProvince,", "      byProvince,\n      approvedTotal,", 1)
open(f,'w').write(s)
print("✓ byProvince rebuilt with districts + approvedTotal")
```

Then `cd server && npm run build` (clean), `pm2 restart misa-server`. A read-only check confirmed 9 approved members, 5 active, all with NULL province at that time.

#### 2.11.6 `src/types/index.ts` and `src/components/dashboard/AnalyticsTab.tsx` [CONFIRMED]

Types, patch (1) (superseded by (2)):

```python
f = 'src/types/index.ts'
s = open(f).read()
if 'byProvince' in s:
    print("• already present")
else:
    old = """  byTier: Record<MembershipTier, number>;
}"""
    new = """  byTier: Record<MembershipTier, number>;
  byProvince: ProvinceBreakdown[];
}

/** Approved members per province. `active` = approved and paid. `total` = all approved. */
export interface ProvinceBreakdown {
  province: string;
  active: number;
  total: number;
}"""
    assert s.count(old) == 1, f"byTier close found {s.count(old)}x"
    open(f,'w').write(s.replace(old, new))
    print("✓ ProvinceBreakdown type added")
```

Types, patch (2) FINAL:

```python
f = 'src/types/index.ts'
s = open(f).read()
old = """/** Approved members per province. `active` = approved and paid. `total` = all approved. */
export interface ProvinceBreakdown {
  province: string;
  active: number;
  total: number;
}"""
new = """/** Approved members per province, with the district breakdown inside. */
export interface ProvinceBreakdown {
  province: string;
  total: number;
  districts: { district: string; total: number }[];
}"""
assert s.count(old) == 1, "ProvinceBreakdown not found"
s = s.replace(old, new)
s = s.replace("  byProvince: ProvinceBreakdown[];", "  byProvince: ProvinceBreakdown[];\n  approvedTotal: number;")
open(f,'w').write(s)
print("✓ types updated")
```

AnalyticsTab patch (1): first card (its markup is superseded by (2), but its `MapPin` import and `provinceRows` lines are still the base for (2)):

```python
f = 'src/components/dashboard/AnalyticsTab.tsx'
s = open(f).read()

if 'Members by Province' in s:
    print("• already present")
else:
    old = """            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};"""
    new = """            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-gray-500" />
            Members by Province
          </CardTitle>
          <p className="text-sm text-gray-500">
            Approved members only. The solid portion of each bar is paid and active.
          </p>
        </CardHeader>
        <CardContent>
          {provinceRows.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">
              No approved members yet. Once applications are approved, their provincial breakdown appears here.
            </p>
          ) : (
            <div className="space-y-3">
              {provinceRows.map((row) => {
                const unspecified = row.province === 'Not specified';
                const widthPct = provinceMax > 0 ? (row.total / provinceMax) * 100 : 0;
                const activePct = row.total > 0 ? (row.active / row.total) * 100 : 0;
                return (
                  <div key={row.province} className="flex items-center gap-3">
                    <span className={"w-32 shrink-0 text-sm " + (unspecified ? "text-gray-400 italic" : "text-gray-700")}>
                      {row.province}
                    </span>
                    <div className="flex-1 h-5 rounded bg-gray-100 overflow-hidden">
                      <div
                        className={"h-full rounded " + (unspecified ? "bg-gray-300" : "bg-blue-200")}
                        style={{ width: widthPct + '%' }}
                      >
                        <div
                          className={"h-full rounded " + (unspecified ? "bg-gray-400" : "bg-blue-600")}
                          style={{ width: activePct + '%' }}
                        />
                      </div>
                    </div>
                    <span className="w-28 shrink-0 text-right text-sm text-gray-600 tabular-nums">
                      {row.active} / {row.total}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
          {provinceRows.some((r) => r.province === 'Not specified') && (
            <p className="mt-4 text-xs text-amber-700 bg-amber-50 border-l-2 border-amber-400 pl-3 py-2 rounded-r">
              Some approved members have no province recorded. Set their province and district from the member directory so they appear in this breakdown.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};"""
    assert s.count(old) == 1, f"tail anchor found {s.count(old)}x"
    s = s.replace(old, new)

    # derived values + MapPin import
    s = s.replace(
        "  BarChart3\n} from 'lucide-react';",
        "  BarChart3,\n  MapPin\n} from 'lucide-react';"
    )
    s = s.replace(
        "  const totalTierMembers = Object.values(stats.byTier).reduce((sum, count) => sum + count, 0);",
        """  const totalTierMembers = Object.values(stats.byTier).reduce((sum, count) => sum + count, 0);
  const provinceRows = stats.byProvince || [];
  const provinceMax = provinceRows.reduce((max, r) => Math.max(max, r.total), 0);"""
    )
    open(f,'w').write(s)
    print("✓ Members by Province card added")
```

AnalyticsTab patch (2) FINAL: replaces the card between its start marker and the component's closing, so it MUST run after patch (1):

```python
f = 'src/components/dashboard/AnalyticsTab.tsx'
s = open(f).read()

start = s.find('      <Card>\n        <CardHeader>\n          <CardTitle className="flex items-center gap-2">\n            <MapPin')
end = s.find('    </div>\n  );\n};')
assert start != -1 and end != -1, "province card bounds not found"

card = '''      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-gray-500" />
            Members by Province
          </CardTitle>
          <p className="text-sm text-gray-500">
            Approved members{approvedTotal > 0 ? ` \\u2014 ${approvedTotal} total` : ''}. Select a province to see its districts.
          </p>
        </CardHeader>
        <CardContent>
          {provinceRows.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">
              No approved members yet. Once applications are approved, their provincial breakdown appears here.
            </p>
          ) : (
            <div className="space-y-5">
              {provinceRows.map((row) => {
                const unspecified = row.province === 'Not specified';
                const pct = approvedTotal > 0 ? (row.total / approvedTotal) * 100 : 0;
                const open = expandedProvince === row.province;
                return (
                  <div key={row.province}>
                    <button
                      type="button"
                      onClick={() => setExpandedProvince(open ? null : row.province)}
                      className="w-full text-left"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className={"flex items-center gap-1 font-medium " + (unspecified ? "text-gray-400 italic" : "text-gray-900")}>
                          <ChevronRight className={"h-3.5 w-3.5 transition-transform " + (open ? "rotate-90" : "")} />
                          {row.province}
                        </span>
                        <span className="text-sm text-gray-600">
                          {row.total} member{row.total === 1 ? '' : 's'} ({pct.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                        <div
                          className={"h-full rounded-full " + (unspecified ? "bg-gray-400" : "bg-blue-600")}
                          style={{ width: pct + '%' }}
                        />
                      </div>
                    </button>
                    {open && (
                      <div className="mt-3 ml-5 space-y-2.5 border-l border-gray-200 pl-4">
                        {row.districts.map((d) => {
                          const dPct = row.total > 0 ? (d.total / row.total) * 100 : 0;
                          return (
                            <div key={d.district}>
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-sm text-gray-600">{d.district}</span>
                                <span className="text-xs text-gray-500">
                                  {d.total} ({dPct.toFixed(1)}%)
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                                <div className="h-full rounded-full bg-blue-400" style={{ width: dPct + '%' }} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {provinceRows.some((r) => r.province === 'Not specified') && (
            <p className="mt-5 text-xs text-amber-700 bg-amber-50 border-l-2 border-amber-400 pl-3 py-2 rounded-r">
              Some approved members have no province recorded. Set their province and district from the member directory so they appear in this breakdown.
            </p>
          )}
        </CardContent>
      </Card>
'''
s = s[:start] + card + s[end:]

# derived state + imports
s = s.replace(
    "  const provinceRows = stats.byProvince || [];\n  const provinceMax = provinceRows.reduce((max, r) => Math.max(max, r.total), 0);",
    "  const provinceRows = stats.byProvince || [];\n  const approvedTotal = stats.approvedTotal || 0;\n  const [expandedProvince, setExpandedProvince] = useState<string | null>(null);"
)
s = s.replace("  BarChart3,\n  MapPin\n} from 'lucide-react';", "  BarChart3,\n  MapPin,\n  ChevronRight\n} from 'lucide-react';")
open(f,'w').write(s)
print("✓ province card rewritten: distribution style + expandable districts")
```

Result seen in a screenshot: the card renders with a single grey "Not specified" row (before provinces were backfilled).

#### 2.11.8 `src/components/MemberManagement.tsx` (BASE not in this chat) [CONFIRMED]

(1) Filter state and chain:

```python
f = 'src/components/MemberManagement.tsx'
s = open(f).read()

if 'provinceFilter' in s:
    print("• already present")
else:
    # 1. constants import
    import re
    m = re.search(r"^import .*from '@/components/ui/select';$", s, re.M)
    assert m, "select import not found"
    s = s[:m.end()] + "\nimport { ZAMBIA_PROVINCES, districtsFor } from '@/constants/zambia';" + s[m.end():]

    # 2. filter state
    a2 = "  const [tierFilter, setTierFilter] = useState<string>('all');"
    assert s.count(a2) == 1
    s = s.replace(a2, a2 + "\n  const [provinceFilter, setProvinceFilter] = useState<string>('all');\n  const [districtFilter, setDistrictFilter] = useState<string>('all');")

    # 3. filter chain
    a3 = """    (statusFilter === 'all' || member.membershipStatus === statusFilter) &&
    (tierFilter === 'all' || member.membershipTier === tierFilter) &&"""
    assert s.count(a3) == 1, "filter chain not found"
    s = s.replace(a3, """    (statusFilter === 'all' || member.membershipStatus === statusFilter) &&
    (tierFilter === 'all' || member.membershipTier === tierFilter) &&
    (provinceFilter === 'all' || member.province === provinceFilter) &&
    (districtFilter === 'all' || member.district === districtFilter) &&""")

    open(f,'w').write(s)
    print("✓ province/district filter state + chain added")
```

(2) CSV export function (note the doubled backslashes: they are inside a normal Python string, so the TSX gets single ones):

```python
f = 'src/components/MemberManagement.tsx'
s = open(f).read()

if 'exportFilteredCsv' in s:
    print("• already present")
else:
    anchor = "  const filteredMembers = members.filter(member =>"
    assert s.count(anchor) == 1
    fn = '''  // Exports exactly what is currently filtered on screen. Contains personal data —
  // downloaded files should be handled according to MISA's data protection obligations.
  const exportFilteredCsv = () => {
    const esc = (v: unknown) => {
      const str = v === null || v === undefined ? '' : String(v);
      return /[",\\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    };
    const headers = ['Member ID', 'First Name', 'Last Name', 'Email', 'Phone', 'Category', 'Tier', 'Status', 'Province', 'District'];
    const rows = filteredMembers.map((m) => [
      m.memberNumber || '', m.firstName, m.lastName, m.email, m.phone || '',
      m.membershipCategory || '', m.membershipTier || '', m.membershipStatus || '',
      m.province || '', m.district || '',
    ]);
    const csv = [headers, ...rows].map((r) => r.map(esc).join(',')).join('\\n');
    const blob = new Blob(['\\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `misa-members-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

'''
    s = s.replace(anchor, fn + anchor, 1)
    open(f,'w').write(s)
    print("✓ exportFilteredCsv added")
```

(3) Province and District selects plus the Export button, inserted after the Tier select (`Download` icon was already imported in that file):

```python
f = 'src/components/MemberManagement.tsx'
s = open(f).read()

if 'Select province' in s:
    print("• already present")
else:
    # find the tier Select block and close it, then append ours
    import re
    m = re.search(r"<Select value=\{tierFilter\} onValueChange=\{setTierFilter\}>.*?</Select>", s, re.S)
    assert m, "tier select block not found"

    addition = m.group(0) + """
              <Select
                value={provinceFilter}
                onValueChange={(v) => { setProvinceFilter(v); setDistrictFilter('all'); }}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Province" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Provinces</SelectItem>
                  {ZAMBIA_PROVINCES.map((pv) => (
                    <SelectItem key={pv} value={pv}>{pv}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={districtFilter}
                onValueChange={setDistrictFilter}
                disabled={provinceFilter === 'all'}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder={provinceFilter === 'all' ? 'All Districts' : 'District'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Districts</SelectItem>
                  {districtsFor(provinceFilter === 'all' ? undefined : provinceFilter).map((d) => (
                    <SelectItem key={d} value={d}>{d}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={exportFilteredCsv} disabled={filteredMembers.length === 0}>
                <Download className="w-4 h-4 mr-2" />
                Export CSV ({filteredMembers.length})
              </Button>"""
    s = s[:m.start()] + addition + s[m.end():]
    open(f,'w').write(s)
    print("✓ province/district filters + CSV export button added")
```

(4) Tier filter had the wrong key `institution` and no Associate:

```python
f = 'src/components/MemberManagement.tsx'
s = open(f).read()
old = '                  <SelectItem value="institution">Institution</SelectItem>'
new = '                  <SelectItem value="institutional">Institutional</SelectItem>\n                  <SelectItem value="associate">Associate</SelectItem>'
assert s.count(old) == 1, f"found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ tier filter: 'institution' -> 'institutional', Associate added")
```

(5) FINAL: tier filter reads tiers from the database (all tiers, including deactivated). The first draft of this script contained a dead line (`end = ...`); this is the cleaned version you ran:

```python
f = 'src/components/MemberManagement.tsx'
s = open(f).read()

if 'tierOptions' in s:
    print("• already present")
else:
    a1 = "  const [tierFilter, setTierFilter] = useState<string>('all');"
    assert s.count(a1) == 1
    s = s.replace(a1, a1 + "\n  const [tierOptions, setTierOptions] = useState<Array<{ tier: string; name: string }>>([]);")

    # The filter lists ALL tiers, active or not: members may still hold a deactivated
    # tier and must remain findable. (The Change Tier dropdown stays active-only.)
    a3 = "  const [districtFilter, setDistrictFilter] = useState<string>('all');"
    assert s.count(a3) == 1
    effect = """

  useEffect(() => {
    memberService.getMembershipConfig()
      .then((rows: any[]) => setTierOptions(rows || []))
      .catch(() => setTierOptions([]));
  }, []);
"""
    s = s.replace(a3, a3 + effect)

    old = """                  <SelectItem value="all">All Tiers</SelectItem>
                  <SelectItem value="bronze">Bronze</SelectItem>
                  <SelectItem value="silver">Silver</SelectItem>
                  <SelectItem value="gold">Gold</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="institutional">Institutional</SelectItem>
                  <SelectItem value="associate">Associate</SelectItem>"""
    new = """                  <SelectItem value="all">All Tiers</SelectItem>
                  {tierOptions.map((t) => (
                    <SelectItem key={t.tier} value={t.tier}>{t.name}</SelectItem>
                  ))}"""
    assert s.count(old) == 1, f"tier items found {s.count(old)}x"
    s = s.replace(old, new)
    open(f,'w').write(s)
    print("✓ tier filter now reads from the database (all tiers, incl. deactivated)")
```

Note: the Category filter in that file offers only Individual and Institutional (students are `membershipCategory = 'individual'` with `membershipTier = 'student'`, so Student is found under the Tier filter).


### 2.12 Registration error message and tier-key cleanup (C30), 2026-07-13

Context: a member (Rita Chiwoni) saw "Registration failed. Please try again." The server had already created her account; the retry hit the unique-email check (HTTP 409) and the frontend threw the server message away.

#### 2.12.1 `src/pages/Register.tsx` catch block [CONFIRMED] (screenshot later showed the new message)

```python
f = 'src/pages/Register.tsx'
s = open(f).read()
old = """    } catch (err) {
      setError('Registration failed. Please try again.');
    }"""
new = """    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      // The server returns a clear message for a duplicate email (409). Surface it,
      // and steer the user to sign in / reset rather than retrying the same email.
      if (/already exists|409/i.test(raw)) {
        setError('An account with this email already exists. Please sign in, or use \\'Forgot password?\\' on the login page if you have forgotten your details.');
      } else if (raw && !/^\\s*$/.test(raw) && !/failed to fetch/i.test(raw)) {
        setError(raw);
      } else {
        setError('Registration failed. Please check your connection and try again.');
      }
    }"""
assert s.count(old) == 1, f"catch block found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ Register.tsx surfaces the real error + duplicate-email guidance")
```

(`AuthContext.register()` already did `throw new Error(error.error || 'Registration failed')` with the server's message, so no change was needed there for the message.)

#### 2.12.2 `src/contexts/AuthContext.tsx`: organisation registrants got tier `institution` [CONFIRMED]

```python
f = 'src/contexts/AuthContext.tsx'
s = open(f).read()
old = "membershipTier: userData.accountType === 'institutional' ? 'institution' : userData.accountType === 'student' ? 'student' : 'bronze',"
new = "membershipTier: userData.accountType === 'institutional' ? 'institutional' : userData.accountType === 'student' ? 'student' : 'bronze',"
assert s.count(old) == 1, f"found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ registration tier: 'institution' -> 'institutional'")
```

#### 2.12.3 Data repair (SQL, see also section 3) [CONFIRMED]

Backup first: `pre-tierfix_<timestamp>.sql`. Four `user` rows (<personal-email>, <personal-email>, <personal-email>, <personal-email>) and one `registrationapplication` row had `membershipTier='institution'`. Fixed by the SQL in section 3.

#### 2.12.4 Eight-location tier-key cleanup and type fix [CONFIRMED] (cwd: project root; both builds clean)

A grep found `'institution'` used as a tier in: `src/config/membershipFees.ts:49`, `src/services/memberService.ts` (3 mock-data spots, lines 138, 284, 410), `src/components/MemberRegistration.tsx:139`, `src/types/index.ts:5`, `server/src/seed.ts:40`, `server/src/membershipFees.ts:49`. Findings: `MemberRegistration.tsx` is not imported anywhere; `membershipFees.ts` (frontend) is imported nowhere; `MEMBERSHIP_FEES` is imported at `server/src/server.ts:15` but never used; `seed.ts` only runs via `npm run seed`.

```python
edits = [
    ('src/config/membershipFees.ts', "tier: 'institution',", "tier: 'institutional',"),
    ('src/services/memberService.ts', "    membershipTier: 'institution',\n    status: 'under_review',", "    membershipTier: 'institutional',\n    status: 'under_review',"),
    ('src/services/memberService.ts', "    availableTiers: ['institution'],", "    availableTiers: ['institutional'],"),
    ('src/services/memberService.ts', "        membershipTier: 'institution',\n        membershipCategory: 'institutional',", "        membershipTier: 'institutional',\n        membershipCategory: 'institutional',"),
    ('src/components/MemberRegistration.tsx', "membershipTier: 'institution'", "membershipTier: 'institutional'"),
    ('server/src/seed.ts', "membershipTier: 'institution',", "membershipTier: 'institutional',"),
    ('server/src/membershipFees.ts', "tier: 'institution',", "tier: 'institutional',"),
]
for path, old, new in edits:
    s = open(path).read()
    n = s.count(old)
    if n == 0:
        print(f"  ⚠ {path}: not found (skipped)")
    else:
        s = s.replace(old, new, 1)
        open(path,'w').write(s)
        print(f"  ✓ {path}")

# The type — root cause. Fix last so the build validates everything.
t = 'src/types/index.ts'
s = open(t).read()
old = "export type MembershipTier = 'bronze' | 'silver' | 'gold' | 'student' | 'institution';"
new = "export type MembershipTier = 'bronze' | 'silver' | 'gold' | 'student' | 'institutional' | 'associate';"
assert s.count(old) == 1, f"type found {s.count(old)}x"
s = s.replace(old, new)
open(t,'w').write(s)
print("  ✓ src/types/index.ts (type corrected + associate added)")
```

Afterwards `grep -rn "'institution'" src/ server/src/` printed nothing, `npm run build` (frontend) and `cd server && npm run build` were clean, and `pm2 restart misa-server` was run.

### 2.13 Payments admin view (C31), 2026-07-20

#### 2.13.1 `server/src/server.ts`: `GET /api/payments` joins the payer and accepts `?status=` [CONFIRMED]

An earlier version of this edit (join only) was shown to you but never run [NOT RUN]; a later grep proved the deployed route had no `include`. The version below is the one that ran and built clean. Base route text it replaced:

```ts
    const { userId } = req.query;
    const filter = userId ? { userId: String(userId) } : {};
    const payments = await prisma.payment.findMany({
      where: filter,
      orderBy: { createdAt: 'desc' }
    });
    res.json(payments);
```

Script:

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """  try {
    const { userId } = req.query;
    const filter = userId ? { userId: String(userId) } : {};
    const payments = await prisma.payment.findMany({
      where: filter,
      orderBy: { createdAt: 'desc' }
    });
    res.json(payments);"""
new = """  try {
    const { userId, status } = req.query;
    const filter: Prisma.paymentWhereInput = {};
    if (userId) filter.userId = String(userId);
    if (status) filter.status = String(status);
    const payments = await prisma.payment.findMany({
      where: filter,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: { firstName: true, lastName: true, email: true, memberNumber: true },
        },
      },
    });
    res.json(payments);"""
assert s.count(old) == 1, f"payments query found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ /api/payments: user join added + optional status filter")
```

The `payment` model relation is named `user` (`user user @relation(fields: [userId], references: [id])`). Backend must be built and `pm2 restart misa-server` run; a build alone does not deploy it (the dashes in the Member column stayed after a build because the process had not been restarted; a screenshot after the restart was not provided).

#### 2.13.2 `src/components/dashboard/PaymentsTab.tsx` (new file) [CONFIRMED]

```tsx
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Coins } from 'lucide-react';
import { memberService } from '@/services/memberService';

interface PaymentRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  transactionId?: string | null;
  createdAt: string;
  tier?: string | null;
  user?: { firstName?: string; lastName?: string; email?: string; memberNumber?: string | null } | null;
}

const statusBadge = (status: string) => {
  const s = (status || '').toLowerCase();
  if (s === 'completed') return <Badge className="bg-green-100 text-green-800 border-green-200">Completed</Badge>;
  if (s === 'pending') return <Badge className="bg-amber-100 text-amber-800 border-amber-200">Pending</Badge>;
  if (s === 'failed') return <Badge className="bg-red-100 text-red-800 border-red-200">Failed</Badge>;
  if (s === 'refunded') return <Badge className="bg-gray-100 text-gray-700 border-gray-200">Refunded</Badge>;
  return <Badge variant="outline">{status}</Badge>;
};

export const PaymentsTab = () => {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    memberService.getPayments()
      .then((rows: any[]) => setPayments(rows || []))
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  }, []);

  const completed = payments.filter((p) => (p.status || '').toLowerCase() === 'completed');
  const totalReceived = completed.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Payments</h2>
          <p className="text-gray-500 mt-1">All membership payments, most recent first.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-700">Total Received</CardTitle>
            <Coins className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">ZMW {totalReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <p className="text-xs text-gray-500">{completed.length} completed payment{completed.length === 1 ? '' : 's'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-gray-700">Total Records</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-900">{payments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-gray-700">Pending</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold text-gray-900">{payments.filter((p) => (p.status || '').toLowerCase() === 'pending').length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500 py-4">Loading payments...</p>
          ) : payments.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="py-2 pr-4 font-medium">Member</th>
                    <th className="py-2 pr-4 font-medium">Amount</th>
                    <th className="py-2 pr-4 font-medium">Method</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Transaction ID</th>
                    <th className="py-2 pr-4 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const name = [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || '\u2014';
                    return (
                      <tr key={p.id} className="border-b last:border-0 hover:bg-gray-50">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-gray-900">{name}</div>
                          <div className="text-xs text-gray-500">{p.user?.memberNumber || p.user?.email || ''}</div>
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">{p.currency} {Number(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-3 pr-4 whitespace-nowrap">{p.paymentMethod}</td>
                        <td className="py-3 pr-4">{statusBadge(p.status)}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-gray-600">{p.transactionId || '\u2014'}</td>
                        <td className="py-3 pr-4 whitespace-nowrap text-gray-600">{new Date(p.createdAt).toLocaleDateString()} {new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
```

That file was written with `cat > src/components/dashboard/PaymentsTab.tsx << 'TSXEOF'`. The `'\u2014'` sequences are real JS escapes inside a JS string, which render correctly.

#### 2.13.3 PaymentsTab follow-up patches

Patch P1: "Show pending" toggle [CONFIRMED] (screenshot showed the "Show pending (3)" link). Script:

```python
f = 'src/components/dashboard/PaymentsTab.tsx'
s = open(f).read()

# add a showPending toggle state
s = s.replace(
    "  const [loading, setLoading] = useState(true);",
    "  const [loading, setLoading] = useState(true);\n  const [showPending, setShowPending] = useState(false);"
)

# derive the visible list: completed always; pending only when toggled
s = s.replace(
    "  const completed = payments.filter((p) => (p.status || '').toLowerCase() === 'completed');",
    """  const completed = payments.filter((p) => (p.status || '').toLowerCase() === 'completed');
  const pendingCount = payments.filter((p) => (p.status || '').toLowerCase() === 'pending').length;
  const visible = showPending ? payments : completed;"""
)

# render `visible` instead of `payments` in the table body + empty check
s = s.replace("          ) : payments.length === 0 ? (", "          ) : visible.length === 0 ? (")
s = s.replace("                  {payments.map((p) => {", "                  {visible.map((p) => {")

# add the toggle button in the Payment History header
s = s.replace(
    '        <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>',
    '''        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle>Payment History</CardTitle>
          {pendingCount > 0 && (
            <button
              type="button"
              onClick={() => setShowPending((v) => !v)}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              {showPending ? 'Hide pending' : `Show pending (${pendingCount})`}
            </button>
          )}
        </CardHeader>'''
)
open(f,'w').write(s)
print("✓ PaymentsTab: defaults to completed only, toggle reveals pending")
```

Patch P2: remove the toggle and request only completed payments from the server [UNCONFIRMED] (you said "only pasted the diagnostic block"; a later message said "it has built", but a screenshot of the final state was not provided). Script:

```python
f = 'src/components/dashboard/PaymentsTab.tsx'
s = open(f).read()

# request only completed from the server
s = s.replace(
    "    memberService.getPayments()",
    "    memberService.getPayments(undefined, 'completed')"
)

# remove the toggle button entirely
import re
s = re.sub(
    r'        <CardHeader className="flex flex-row items-center justify-between space-y-0">\s*<CardTitle>Payment History</CardTitle>.*?</CardHeader>',
    '        <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>',
    s, flags=re.S
)

# drop showPending state + visible logic; render completed directly
s = s.replace("\n  const [showPending, setShowPending] = useState(false);", "")
s = s.replace(
    """  const completed = payments.filter((p) => (p.status || '').toLowerCase() === 'completed');
  const pendingCount = payments.filter((p) => (p.status || '').toLowerCase() === 'pending').length;
  const visible = showPending ? payments : completed;""",
    "  const completed = payments;"
)
s = s.replace("          ) : visible.length === 0 ? (", "          ) : completed.length === 0 ? (")
s = s.replace("                  {visible.map((p) => {", "                  {completed.map((p) => {")
open(f,'w').write(s)
print("✓ toggle removed; only completed requested")
```

Patch P3: `getPayments` accepts a status, `src/services/memberService.ts` [UNCONFIRMED], required by P2:

```python
f = 'src/services/memberService.ts'
s = open(f).read()
old = """  async getPayments(userId?: string): Promise<Payment[]> {
    try {
      const url = new URL(`${API_BASE}/payments`, window.location.origin);
      if (userId) url.searchParams.append('userId', userId);
      return await fetchJson(url.toString());"""
new = """  async getPayments(userId?: string, status?: string): Promise<Payment[]> {
    try {
      const url = new URL(`${API_BASE}/payments`, window.location.origin);
      if (userId) url.searchParams.append('userId', userId);
      if (status) url.searchParams.append('status', status);
      return await fetchJson(url.toString());"""
assert s.count(old) == 1, f"getPayments found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ getPayments accepts status")
```

You asked for the "Pending" summary card (the third of three top cards) to be removed too, leaving only "Total Received" and "Total Records". NO patch for that was ever written or run. [NOT RUN]

#### 2.13.4 `src/pages/Dashboard.tsx`: new `payments` tab [CONFIRMED]

```python
f = 'src/pages/Dashboard.tsx'
s = open(f).read()

if "case 'payments'" in s:
    print("• already wired")
else:
    # 1. import — anchor on an existing dashboard import
    import re
    m = re.search(r"import \{ AnalyticsTab \} from '@/components/dashboard/AnalyticsTab';", s)
    assert m, "AnalyticsTab import not found"
    s = s[:m.end()] + "\nimport { PaymentsTab } from '@/components/dashboard/PaymentsTab';" + s[m.end():]

    # 2. add the case, mirroring the analytics guard pattern
    anchor = """      case 'analytics':
        return isAdmin ? <AnalyticsTab stats={stats} /> : <OverviewTab user={user} isAdmin={isAdmin} canAccessMemberFeatures={canAccessMemberFeatures} stats={stats} announcements={announcements} certificate={certificate} setActiveTab={setActiveTab} getStatusBadge={getStatusBadge} getTierBadge={getTierBadge} />;"""
    assert s.count(anchor) == 1, "analytics case not found"
    add = anchor + """
      case 'payments':
        return isAdmin ? <PaymentsTab /> : <OverviewTab user={user} isAdmin={isAdmin} canAccessMemberFeatures={canAccessMemberFeatures} stats={stats} announcements={announcements} certificate={certificate} setActiveTab={setActiveTab} getStatusBadge={getStatusBadge} getTierBadge={getTierBadge} />;"""
    s = s.replace(anchor, add)
    open(f,'w').write(s)
    print("✓ Dashboard: import + case 'payments' added")
```

#### 2.13.5 `src/components/dashboard/Sidebar.tsx`: Payments button [CONFIRMED]

The first script's import auto-edit did not apply (the lucide import is a multi-line block), so a second script added `Coins`.

```python
f = 'src/components/dashboard/Sidebar.tsx'
s = open(f).read()

if '"payments"' in s:
    print("• already present")
else:
    anchor = '{isAdmin && <Button variant={activeTab === "analytics" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("analytics")}><BarChart3 className="mr-3 h-4 w-4 shrink-0" /><span className="truncate">Analytics</span></Button>}'
    assert s.count(anchor) == 1, "analytics sidebar button not found"
    add = anchor + '\n          {isAdmin && <Button variant={activeTab === "payments" ? "default" : "ghost"} className={itemCls()} onClick={() => handleNav("payments")}><Coins className="mr-3 h-4 w-4 shrink-0" /><span className="truncate">Payments</span></Button>}'
    s = s.replace(anchor, add)

    # ensure Coins is imported from lucide
    if 'Coins' not in s.split('from "lucide-react"')[0] and "Coins" not in s.split("from 'lucide-react'")[0]:
        # add to the existing lucide import line that has Megaphone
        s = s.replace("Megaphone, ClipboardList, X, Settings, ChevronDown, Server,",
                      "Megaphone, ClipboardList, X, Settings, ChevronDown, Server, Coins,")
    open(f,'w').write(s)
    print("✓ Sidebar: Payments button added")
```

```python
f = 'src/components/dashboard/Sidebar.tsx'
s = open(f).read()
old = "  Megaphone, ClipboardList, X, Settings, ChevronDown, Server,"
new = "  Megaphone, ClipboardList, X, Settings, ChevronDown, Server, Coins,"
assert s.count(old) == 1, f"import line found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ Coins imported in Sidebar")
```

#### 2.13.6 `src/components/dashboard/OverviewTab.tsx`: Monthly Revenue card opens Payments [CONFIRMED]

```python
f = 'src/components/dashboard/OverviewTab.tsx'
s = open(f).read()
old = '''          <Card className="bg-gradient-to-br from-purple-50 to-violet-50 border-purple-100">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Monthly Revenue</CardTitle>
              <Coins className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">ZMW {stats.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <p className="text-xs text-purple-600">This month</p>
            </CardContent>
          </Card>'''
new = '''          <Card
            className={"bg-gradient-to-br from-purple-50 to-violet-50 border-purple-100 " + (isAdmin ? "cursor-pointer transition-shadow hover:shadow-md" : "")}
            onClick={isAdmin ? () => setActiveTab('payments') : undefined}
          >
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-gray-700">Monthly Revenue</CardTitle>
              <Coins className="h-4 w-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-gray-900">ZMW {stats.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
              <p className="text-xs text-purple-600">{isAdmin ? 'This month \u00b7 view all payments' : 'This month'}</p>
            </CardContent>
          </Card>'''
assert s.count(old) == 1, f"revenue card found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ Monthly Revenue card clickable (admin → payments)")
```

After 2.13.4 to 2.13.6: `npm run build` clean.


### 2.14 PrimePay mobile-money narration includes the member's name (C32), 2026-07-20 [CONFIRMED]

Target: route `POST /api/payments/mobile-money/initiate` in `server/src/server.ts`. The full route as it stood AFTER these edits is reproduced in Appendix A.2.

Three separate scripts, each run once (cwd: project root). A first combined script [FAILED] with "narration lines found 0x" (the two `narration` lines sit 17 lines apart in different objects) and wrote nothing, because its asserts ran before the single write. Do not use it.

Edit 1, widen the existing user lookup (no extra query):

```python
f = 'server/src/server.ts'
s = open(f).read()
old = "    const payingUser = await prisma.user.findUnique({ where: { id: userId }, select: { isAssociate: true } });"
new = "    const payingUser = await prisma.user.findUnique({ where: { id: userId }, select: { isAssociate: true, firstName: true, lastName: true, memberNumber: true } });"
assert s.count(old) == 1, f"found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ 1/3 query widened")
```

Edit 2, define `payerLabel` right after `externalRef`:

```python
f = 'server/src/server.ts'
s = open(f).read()
anchor = "    const externalRef = `MISA-${userId.slice(0, 8)}-${Date.now()}`;"
assert s.count(anchor) == 1, f"externalRef found {s.count(anchor)}x"
add = anchor + """
    // Name (and member number, once assigned) so the payment is identifiable on PrimePay.
    const payerName = [payingUser?.firstName, payingUser?.lastName].filter(Boolean).join(' ').trim();
    const payerLabel = payingUser?.memberNumber ? `${payingUser.memberNumber} ${payerName}`.trim() : (payerName || userId.slice(0, 8));"""
open(f,'w').write(s.replace(anchor, add))
print("✓ 2/3 payerLabel defined")
```

Edit 3, the narration sent to PrimePay (only the `payment_narration` line; the local `description:` on the DB record was left as `narration || \`MISA Membership - ${tier}\``):

```python
f = 'server/src/server.ts'
s = open(f).read()
old = "        payment_narration: narration || `MISA Membership - ${tier}`,"
new = "        payment_narration: `MISA ${payerLabel} - ${tier}`,"
assert s.count(old) == 1, f"found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ 3/3 narration now carries the member name")
```

Problem hit: the build then failed with "Cannot redeclare block-scoped variable 'payerName' / 'payerLabel'", because the comment plus the two `const` lines had ended up in the file twice (cause unknown; Edit 2 was likely applied twice). It was fixed by looking at the exact bytes and deleting the duplicate copy:

```bash
sed -n '2175,2182p' server/src/server.ts | cat -A     # inspect
sed -i '2179,2181d' server/src/server.ts              # delete the duplicate comment + 2 const lines
```

(Those line numbers are specific to that file state; do NOT reuse them.) The correct end state is exactly ONE copy of those three lines directly after the `externalRef` line. Then `cd server && npm run build` (clean) and `pm2 restart misa-server`.

[NOT RUN]: a temporary `console.log('[primepay] narration ...')` line was offered but you chose not to add it.

The narration has NOT been verified on PrimePay's side. Whether PrimePay truncates long narrations is unknown.

### 2.15 `POST /api/members` (admin "Add New Member") (C36), 2026-08-31

The route's BASE in this chat's first view was `data: { id: uuidv4(), ...req.body }`. By 2026-08-31 someone had already replaced it with a whitelisted version (`MEMBER_CREATE_FIELDS`, required `email/firstName/lastName`, required `membershipTier`, DOB handling). That whitelist rewrite is NOT authored in this chat. The only parts of it visible in this chat are in Appendix A.3.

Root cause of the repeated "Failed to add member" toast: `P2002 Unique constraint failed on User_email_key` (the person already had an account) in all observed cases (Sheira Kalunga, Rodex Chali, Christine Phiri). The catch block never logged anything server-side, so it could not be diagnosed.

Patch 1, logging in the catch block. First attempt [FAILED] (anchor lacked the blank line before `app.get('/api/members/:id'`). Working version [CONFIRMED]:

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """    res.json(newMember);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

app.get('/api/members/:id', authenticateToken, async (req, res) => {"""
new = """    res.json(newMember);
  } catch (err) {
    // Log the real error server-side — the browser only ever showed "Failed to add
    // member" with no detail, which made this bug impossible to diagnose after the fact.
    console.error('POST /api/members failed. Body was:', JSON.stringify(req.body), 'Error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

app.get('/api/members/:id', authenticateToken, async (req, res) => {"""
assert s.count(old) == 1, f"anchor found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ POST /api/members now logs the real error + the submitted body")
```

Patch 2a, clear message for a duplicate email. This script RAN (it printed its success line), but the following build FAILED with TS1361 ("'Prisma' cannot be used as a value because it was imported using 'import type'"), so 2b was needed.

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """    res.json(newMember);
  } catch (err) {
    // Log the real error server-side — the browser only ever showed "Failed to add
    // member" with no detail, which made this bug impossible to diagnose after the fact.
    console.error('POST /api/members failed. Body was:', JSON.stringify(req.body), 'Error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});"""
new = """    res.json(newMember);
  } catch (err) {
    console.error('POST /api/members failed. Body was:', JSON.stringify(req.body), 'Error:', err);
    // Duplicate email is the common case: this person already has an account (often from
    // self-registering earlier). Give the admin a clear, actionable message instead of a
    // raw database error.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return res.status(409).json({ error: 'A member with this email already exists. Check the member directory — they may already have an account.' });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});"""
assert s.count(old) == 1, f"anchor found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ duplicate-email case now returns a clear message")
```

Patch 2b, runtime-safe check (replaces only the `if` block written by 2a) [CONFIRMED]:

```python
f = 'server/src/server.ts'
s = open(f).read()

old = """    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return res.status(409).json({ error: 'A member with this email already exists. Check the member directory — they may already have an account.' });
    }"""
new = """    // P2002 = unique constraint violation. Checking the error shape directly (rather than
    // Prisma.PrismaClientKnownRequestError) since Prisma is imported as a type-only import here.
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return res.status(409).json({ error: 'A member with this email already exists. Check the member directory — they may already have an account.' });
    }"""
assert s.count(old) == 1, f"anchor found {s.count(old)}x"
open(f,'w').write(s.replace(old, new))
print("✓ P2002 check now uses runtime shape check, not the type-only Prisma import")
```

Resulting catch block after Patch 1, 2a and 2b (ASSEMBLED by applying the scripts in order, not pasted from the server):

```ts
    res.json(newMember);
  } catch (err) {
    console.error('POST /api/members failed. Body was:', JSON.stringify(req.body), 'Error:', err);
    // Duplicate email is the common case: this person already has an account (often from
    // self-registering earlier). Give the admin a clear, actionable message instead of a
    // raw database error.
    // P2002 = unique constraint violation. Checking the error shape directly (rather than
    // Prisma.PrismaClientKnownRequestError) since Prisma is imported as a type-only import here.
    if (err && typeof err === 'object' && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return res.status(409).json({ error: 'A member with this email already exists. Check the member directory — they may already have an account.' });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});
```


Check that confirmed the cause: `SELECT ... FROM user WHERE email='<personal-email>'` returned a row created 2026-07-10; `<personal-email>` existed (created 2026-08-31 10:39:47). Add Member does not send any email itself (grep of lines 899 to 977 found no `sendEmail`/mailer calls; at that time).

### 2.16 Registration pause banner and pre-wizard backup (C37, C38), 2026-09-02

Backup [CONFIRMED]:

```bash
cd /home/misamembership/htdocs/misamembership.online
mkdir -p ~/pre-wizard-backup-$(date +%Y%m%d)
cp -r src ~/pre-wizard-backup-$(date +%Y%m%d)/src
cp -r server/src ~/pre-wizard-backup-$(date +%Y%m%d)/server-src
cd server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
mysqldump --no-tablespaces -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > ~/pre-wizard-backup-$(date +%Y%m%d)/misamdb_$(date +%Y%m%d_%H%M%S).sql
unset DBPASS
```

Result listing: `misamdb_20260902_065114.sql` (559K), `server-src/`, `src/`. Those folders lived on the lost server.

Pause banner on the OLD `Register.tsx` [UNCONFIRMED in this chat: no output was pasted; the uploaded v6 handoff from another chat says "REGISTRATION_PAUSED flag" exists on the old page]. Run from the project root against the BASE `Register.tsx` that was pasted in full in this chat (281 lines). It adds a module-level `const REGISTRATION_PAUSED = true;`, shows an `Alert` instead of the form when true, and wraps the `<form>` in a ternary:

```python
f = 'src/pages/Register.tsx'
s = open(f).read()

# Temporary registration pause. Set REGISTRATION_PAUSED = false to re-enable — this whole
# block is designed to be removed cleanly once the wizard replaces this flow.
old = "const Register = () => {"
new = """// TEMPORARY: registrations paused while the signup flow is rebuilt (Sep 2026).
// Set to false to re-enable the form below. Remove this whole flag + banner block once
// the new wizard replaces this page.
const REGISTRATION_PAUSED = true;

const Register = () => {"""
assert s.count(old) == 1
s = s.replace(old, new, 1)

# Insert a banner + disable the form right after the CardHeader closes, before <form>
old2 = "        </CardHeader>\n        <form onSubmit={handleSubmit}>"
new2 = """        </CardHeader>
        {REGISTRATION_PAUSED ? (
          <CardContent className="space-y-4 text-center py-10">
            <Alert>
              <AlertDescription className="text-gray-700">
                New registrations are temporarily paused while we upgrade the sign-up process.
                Please check back soon. If you already have an account, you can{' '}
                <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">sign in</Link> as normal.
              </AlertDescription>
            </Alert>
          </CardContent>
        ) : (
        <form onSubmit={handleSubmit}>"""
assert s.count(old2) == 1
s = s.replace(old2, new2, 1)

# close the conditional right after the form's closing tag, before </Card>
old3 = "        </form>\n      </Card>"
new3 = "        </form>\n        )}\n      </Card>"
assert s.count(old3) == 1
s = s.replace(old3, new3, 1)

open(f,'w').write(s)
print("✓ registration pause banner added, form hidden behind REGISTRATION_PAUSED flag")
```

The wizard (`src/pages/RegistrationWizard.tsx`) and the `App.tsx` route swap that replaced `/register` were built in a different chat. Nothing of them is in this chat.


---

## 3. SQL statements and Prisma schema changes that were run

Only statements that CHANGED data or schema are reproduced. Read-only diagnostic `SELECT`, `SHOW TABLES` and `SHOW COLUMNS` queries (dozens, used to inspect users, payments, tiers, applications and last logins) changed nothing and are not reproduced.

Database facts seen: MySQL, database `misamdb`, user `misam`, host `127.0.0.1:3306`, Prisma 5.22.0, schema applied with `npx prisma db push` (not migrations). Tables seen via `SHOW TABLES`: `_prisma_migrations`, `announcement`, `announcementrecipient`, `auditlog`, `backup`, `backupconfig`, `disasterrecoveryplan`, `document`, `membershipconfig`, `payment`, `registrationapplication`, `restorepoint`, `subscription`, `systemconfig`, `user`.

Column facts seen: `membershipconfig` = `id varchar(191) PK`, `tier varchar(191) UNIQUE`, `name varchar(191)`, `price double`, `currency varchar(191) default 'ZMW'`, `billingPeriod varchar(191) default 'yearly'`, `features text` (a JSON array string), `isActive tinyint(1) default 1`, `updatedAt datetime(3)`, `updatedBy varchar(191) NULL`. `payment` = `id`, `userId`, `subscriptionId NULL`, `amount double`, `currency default 'ZMW'`, `status default 'completed'`, `paymentMethod`, `transactionId NULL`, `description`, `createdAt datetime(3) default now`, `billingPeriod NULL`, `tier NULL`. `user.password` is `String?` (nullable). `user.membershipTier` is NOT NULL in the database (an attempt to set it NULL errored). `user` has a unique index named `User_email_key`.

### 3.1 Prisma schema edits

1. `model auditlog`: `userId String` became `userId String?`, and `user user @relation(...)` became `user? ...` (optional). Script in 2.4.1. Then `npx prisma db push`.
2. `model user` and `model registrationapplication`: added `province String?` and `district String?` directly after the `city String?` line in each. Script in 2.11.1. Then `npx prisma db push`.

No `prisma migrate` was used. Both pushes reported "Your database is now in sync with your Prisma schema."

### 3.2 Data wipe, 2026-07-09 ~06:30

Preceded by `mysqldump` to `/home/misamembership/db-backups/PRE-WIPE-FINAL_20260709_063020.sql`. Command run (heredoc via `mysql -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb`):

```sql
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Remove the rogue "Associate" tier (associate is a 50% discount flag, not a tier)
DELETE FROM membershipconfig WHERE tier = 'institution';

-- 2. Wipe all member data (keep the 2 admins)
DELETE FROM announcementrecipient;
DELETE FROM announcement;
DELETE FROM document;
DELETE FROM payment;
DELETE FROM subscription;
DELETE FROM registrationapplication;
DELETE FROM auditlog;
DELETE FROM user WHERE role <> 'admin';

-- 3. Reset admin membership fields so they look clean
UPDATE user SET memberNumber = NULL, membershipStatus = 'inactive', membershipTier = NULL,
       resetToken = NULL, resetTokenExpiry = NULL, isAssociate = 0
WHERE role = 'admin';

SET FOREIGN_KEY_CHECKS = 1;
```

Actual result: the `UPDATE user ...` failed with `ERROR 1048 (23000): Column 'membershipTier' cannot be null`. The statements before it (all the `DELETE`s) had already run, so the wipe itself succeeded. Verified afterwards: users 2 (both admins), applications 0, payments 0, subscriptions 0, documents 0, auditlogs 0, announcements 0; the rogue `institution` tier was gone; the admins still had `membershipStatus='active'`, `membershipTier='admin'`, `memberNumber NULL`. The admin reset fields were NOT applied. Session-scoped `FOREIGN_KEY_CHECKS` was back to 1 in a new session.

(A previous, earlier wipe is described only in the compaction summary and is not in this chat.)

### 3.3 Associate tier insert, 2026-07-09

```sql
INSERT INTO membershipconfig (id, tier, name, price, currency, billingPeriod, features, isActive, updatedAt, updatedBy)
VALUES (
  UUID(),
  'associate',
  'Associate',
  100,
  'ZMW',
  'yearly',
  'For media training institutions, journalists'' associations and aligned organisations\nAccess to MISA events\nNewsletter subscription\nDigital membership card',
  1,
  NOW(3),
  'system'
);
```

That row's `features` was in the wrong format (newline text, the app expects a JSON array). Fixed by:

```sql
UPDATE membershipconfig
SET features = '["For media training institutions and journalists associations","Organisations sharing MISA Zambia values","Access to MISA events","Digital membership card"]'
WHERE tier = 'associate';
```

Resulting tier table: `associate` 100, `student` 100, `bronze` 200, `silver` 300, `gold` 500, `institutional` 2000 (all `isActive=1`). The existing `student` row's features were `["For journalism/media studies students","Must be endorsed by institution","Access to MISA events","Digital membership card"]`. The other tier rows' feature text is not in this chat (only the seed defaults in A.5, which do not overwrite existing rows).

### 3.4 Tier-key data repair, 2026-07-13

Backup: `/home/misamembership/db-backups/pre-tierfix_<timestamp>.sql`.

```sql
UPDATE user SET membershipTier='institutional' WHERE membershipTier='institution';
```

```sql
UPDATE registrationapplication SET membershipTier='institutional' WHERE membershipTier='institution';
```

Affected: 4 user rows (<personal-email>, <personal-email>, <personal-email>, <personal-email>) and 1 application row. The compaction summary says another cleanup later fixed 20 more user rows; those statements are only described in the uploaded v6 handoff (other chat), not here.

### 3.5 Other database operations

- `mysqldump --no-tablespaces` backups were taken at: before the wipe (2026-07-09), `live_20260710_073436.sql` (taken before the status-change fix), `pre-province_20260710_091622.sql`, `pre-tierfix_<timestamp>.sql`, and `misamdb_20260902_065114.sql` in `~/pre-wizard-backup-20260902/`. A second `live_<timestamp>.sql` is mentioned only in the compaction era notes. All of these lived on the lost server.
- Nothing else was run against the database in this chat except `SELECT`s and the Prisma pushes.

---

## 4. Environment variables (names only)

Changed in this chat (all in `server/.env`, restart required after editing):

- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: switched from a Gmail account to Brevo on 2026-08-31. `SMTP_PASS` held a Brevo SMTP key.
- `SMTP_PASS` was also edited once earlier (spaces stripped from a Gmail app password) as a test; superseded.

Referenced by code seen in this chat but NOT changed here (so their names are known, their values are not and must come from your own records):

- `DATABASE_URL` (used by shell commands to extract the DB password)
- `JWT_SECRET` (referenced in the login handler as `JWT_SECRET`; where it is defined was not shown)
- `PRIMEPAY_API_KEY`, `PRIMEPAY_CALLBACK_USERNAME`, `PRIMEPAY_CALLBACK_PASSWORD`
- `PRIMEPAY_COLLECTION_BASE_URL`, `PRIMEPAY_CARD_BASE_URL` (optional, with defaults in `primePayIntegration.ts`)
- `APP_BASE_URL` (used by the card flow and by email templates, `process.env.APP_BASE_URL || 'https://misamembership.online'`; its definition in `server.ts` was not shown)
- `PRIMEPAY_*` and the SMTP variables are the only integration secrets seen.

A comment in the old `.env` said "Email (SMTP) — test with Gmail; MISA swaps to their own at handover". The existing mailer (`server/src/mailer.ts`, base not in this chat) reads `SMTP_HOST/PORT/USER/PASS/FROM` and logs `[mailer] sent ...` or `[mailer] FAILED ...`.

---

## 5. New or changed routes, templates and constants

### 5.1 Backend endpoints (`server/src/server.ts`)

| Method and path | Change | Section |
|---|---|---|
| `GET /api/announcements` | broadcast targets reach ACTIVE members only; `student` target by tier | 2.3.1 |
| `POST /api/announcements` | emails the targeted audience after creating | 2.3.4 |
| `POST /api/applications` | after validation, copies KYC fields to the user (incl. province, district) | 2.8.1, 2.11.7 |
| `POST /api/applications/:id/under-review` | NEW, admin only: sets application and user to `under_review`, sends `applicationUnderReviewEmail` | 2.8.5 |
| `PUT /api/members/:id` | whitelist `EDITABLE_USER_FIELDS` (+ province, district), ownership check, `registrationStatus` limited for non-admins, admin-only `membershipStatus/membershipTier/membershipCategory/isAssociate`, server-set `updatedAt` | 2.8.3, 2.9, 2.10, 2.11.7 |
| `GET /api/stats` | adds `byProvince` (province with district breakdown) and `approvedTotal`, approved applicants only | 2.11.5 |
| `GET /api/payments` | joins `user` (firstName, lastName, email, memberNumber); optional `?status=` and `?userId=` | 2.13.1 |
| `POST /api/payments/mobile-money/initiate` | narration sent to PrimePay is `MISA <memberNumber> <name> - <tier>` | 2.14 |
| `POST /api/members` | logs real error; P2002 returns 409 with a clear message | 2.15 |
| `logAction()` helper | nulls the audit FK when the actor is not a real user | 2.4.2 |
| `assertTierAllowedForUser`, tier stats, seed | `institution` replaced by `institutional` | 2.7 |
| `DEFAULT_TIERS` seed | institutional (2000) and associate (100) replace the old `institution` entry | 2.7 |

Existing endpoints seen but unchanged here: `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/membership-config` (public), `GET /api/members`, `GET /api/members/:id`, `DELETE /api/members/:id`, the mobile-money status and callback routes, the card initiate, callback and return routes, `GET /api/audit` and `/api/audit-logs`, `PUT /api/applications/:id`, `POST /api/applications/:id/request-info`.

### 5.2 Frontend (no new URL routes in this chat)

A new dashboard tab key `payments` (`activeTab === 'payments'`) renders `PaymentsTab`, reachable from a new admin-only sidebar button and from the Monthly Revenue card. `/register` was swapped to a wizard in a different chat.

### 5.3 Email templates (`server/src/emailTemplates.ts`)

- `announcementEmail(name, title, content)` returns `{ subject, html }`. Verbatim in 2.3.3.
- `applicationUnderReviewEmail(name)` returns `{ subject, html }`. Verbatim in 2.8.6.
- Both call an existing helper `shell(title, bodyHtml, { label, url })` whose source is NOT in this chat.
- Existing templates named in this chat (not authored here): `welcomeEmail`, `applicationApprovedEmail`, `applicationRejectedEmail`, `infoRequestedEmail`, `paymentReceiptEmail`, `passwordResetEmail`. `memberInviteEmail` is mentioned in the v6 handoff (other chat).
- The `sendEmail(to, subject, html)` function is imported from the mailer in `server.ts` (import line not shown).

### 5.4 Constants

- `src/constants/zambia.ts`: `ZAMBIA_DISTRICTS`, `ZAMBIA_PROVINCES`, `districtsFor` (10 provinces, 116 districts). Full script in 2.11.2.
- `EDITABLE_USER_FIELDS` (profile whitelist) in 2.10, assembled.
- `MEMBER_CREATE_FIELDS` in A.6.
- `DEFAULT_TIERS` in 2.7 and A.5. Tier keys: `bronze`, `silver`, `gold`, `student`, `institutional`, `associate` (never `institution`).
- Index page constants `FEE_DETAILS`, `FEE_ORDER`, `FALLBACK_FEES` (2.2.6, unconfirmed).

---

## 6. Deploy steps used

All commands were run by you over SSH as `root` on `srv422003`. Project root: `/home/misamembership/htdocs/misamembership.online`.

Frontend change:

```bash
cd /home/misamembership/htdocs/misamembership.online
npm run build          # outputs to dist/; nginx serves dist/; no restart needed; hard-refresh the browser
```

Backend change:

```bash
cd /home/misamembership/htdocs/misamembership.online/server
npm run build          # runs tsc, outputs server/dist/server.js
pm2 restart misa-server
```

A build alone does NOT deploy backend changes. This bit twice (the payments name join, and `.env` changes).

Schema change:

```bash
cd /home/misamembership/htdocs/misamembership.online/server
npx prisma db push     # applies schema.prisma to MySQL and regenerates the Prisma client
# then npm run build and pm2 restart misa-server
```

Backup before any schema or data change:

```bash
cd /home/misamembership/htdocs/misamembership.online/server
DBPASS=$(grep DATABASE_URL .env | sed -E 's|.*mysql://[^:]+:([^@]+)@.*|\1|')
mysqldump --no-tablespaces -h 127.0.0.1 -P 3306 -u misam -p"$DBPASS" misamdb > /home/misamembership/db-backups/NAME_$(date +%Y%m%d_%H%M%S).sql
unset DBPASS
```

Editing method: nearly all source edits were `python3 << 'PYEOF' ... PYEOF` heredocs doing `s.replace(old, new)` after `assert s.count(old) == 1`. When an assert failed with "found 0x", the cause was always whitespace or a blank line, and `sed -n 'A,Bp' file | cat -A` was used to see exact bytes.

Process and server facts seen:

- PM2 app name `misa-server`, fork mode, runs `npm start` which is `node dist/server.js`, listens on port 3002 ("Backend server running on port 3002"). Logs: `/root/.pm2/logs/misa-server-out.log` and `misa-server-error.log`.
- Backend package name `crimson-iguana-backend@1.0.0`, scripts seen: `build` (`tsc`), `start` (`node dist/server.js`), `seed` (`ts-node src/seed.ts`).
- Frontend package name `vite_react_shadcn_ts@0.0.0`, build script `node ./node_modules/vite/bin/vite.js build`, Vite 6.3.4, esbuild 0.25.3 (under `node_modules/.pnpm`), shadcn CLI 4.13.0. Node v20.20.1, npm 10.8.2.
- Project root listing seen: `AI_RULES.md`, `components.json`, `CRITICAL_FIXES_REPORT.md`, `customer.md`, `dist`, `eslint.config.js`, `eslint-report.txt`, `IMPLEMENTATION_SUMMARY.md`, `index.html`, `institutionalform.md`, `individualform.md`, `misa-backup.zip`, `node_modules`, `package.json`, `package-lock.json`, `pnpm-lock.yaml`, `postcss.config.js`, `public`, `README.md`, `server`, `src`, `tailwind.config.ts`, `tsconfig.app.json`, `tsconfig.json`, `tsconfig.node.json`, `uploads`, `vercel.json`, `vite.config.ts`. No `.git`.
- Uploaded KYC documents were stored under `uploads/documents/` (outside `dist/`).
- Server IP seen in DNS: `185.230.64.131` (Hostinger VPS). A new server will have a different IP; the DNS `A` record for `@` must be updated.
- The compaction summary says nginx serves `dist/` and proxies `/api` and `/uploads` to port 3002. The nginx config itself is not in this chat.

### 6.1 Brevo email setup (C35), 2026-08-31

Done in the Brevo dashboard and Hostinger DNS (both external to the VPS, so they may still exist):

1. Brevo: Senders, Domains: add domain `misamembership.online`. Setup method "Manual". Branded subdomain was skipped (optional).
2. Hostinger DNS records added (type, name, value). Brevo reported all four matched:
   - `TXT`, `@`, `brevo-code:b023ac8923146af3b2a2325374a2...` (value truncated on screen; regenerate or copy from Brevo)
   - `CNAME`, `brevo1._domainkey`, `b1.misamembership-online.dkim.brevo.com`
   - `CNAME`, `brevo2._domainkey`, `b2.misamembership-online.dkim.brevo.com`
   - `TXT`, `_dmarc`, `v=DMARC1; p=none; rua=mailto:rua@dmarc.bre...` (value truncated on screen; copy from Brevo)
3. Brevo: added sender `noreply@misamembership.online`, display name `MISA Zambia`.
4. Brevo SMTP relay: host `smtp-relay.brevo.com`, port `587`; an SMTP key named "MISA Zambia" existed (expires 2027-08-31). Put host, port, login, key and the From address into `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, then `pm2 restart misa-server`.
5. Test: `POST /api/auth/forgot-password` for an admin email; log line `[mailer] sent "Reset your MISA Zambia password" ... @misamembership.online>`; Brevo log showed Sent, Delivered, First opening.

### 6.2 Suggested rebuild order (my suggestion, not something that was done in this chat)

1. Restore the codebase and database from any off-server backup you have (see section 7).
2. Apply this file's patches only to files whose BASE you have recovered.
3. `npx prisma db push` after the schema edits, rebuild and restart.
4. Re-run the SQL repairs only if the restored data still contains the old values.


---

## 7. Not recoverable from this chat

This section lists what I cannot reproduce exactly. Nothing below has been guessed or filled in.

### 7.1 Base files (the code these patches edit)

The patches in section 2 only work against the files as they were. The BASE of these files is not in this chat (or only fragments are, see Appendix A):

- `src/components/MembershipCertificate.tsx` (certificate design, CSS, seal markup, print rules; only lines 140 to 155 of its print CSS were partly seen)
- `src/components/KycApplicationForm.tsx` (675 lines)
- `src/components/MemberProfile.tsx`, `src/components/MemberManagement.tsx`, `src/components/MemberList.tsx`
- `src/components/dashboard/AnalyticsTab.tsx`, `OverviewTab.tsx`, `AnnouncementsTab.tsx`, `SettingsTab.tsx`, `SubscriptionTab.tsx`, `Sidebar.tsx` (only fragments)
- `src/components/RegistrationApproval.tsx`, `src/components/AuditLogViewer.tsx`, `src/components/AddMemberDialog.tsx`
- `src/pages/Dashboard.tsx`, `Login.tsx`, `ResetPassword.tsx`, `App.tsx`
- `src/contexts/AuthContext.tsx` (only lines 119 to 150 seen), `src/services/memberService.ts` (only fragments), `src/types/index.ts` (only fragments)
- `src/config/membershipFees.ts`, `server/src/membershipFees.ts`, `server/src/seed.ts`
- `server/src/server.ts` (thousands of lines; only the pieces in section 2 and Appendix A were seen), `server/src/mailer.ts`, the base of `server/src/emailTemplates.ts` including the `shell()` helper and the templates other than the two I appended
- `server/prisma/schema.prisma` (only `model auditlog` and a few line fragments were seen; no full model for `user`, `registrationapplication`, `payment`, `subscription`, `document`, `announcement` and the rest)
- `package.json` files (so no dependency list or exact versions beyond those in section 6)

Where these exist: the lost server's `~/pre-wizard-backup-20260902/` (src and server-src copies), `misa-backup.zip` in the project root, and `.page-backups/` (landing page only). All were on the lost server. Check any off-server copy (your PC, a download of the zip, Hostinger server snapshots or backups, any provider backup).

### 7.2 Work done in OTHER chats (code not present here)

The uploaded v6 handoff (Appendix B) describes these. This chat contains no code for them:

- `src/pages/RegistrationWizard.tsx` (about 1025 lines, 3 steps, localStorage save of Step 2)
- `src/pages/Login.tsx` changes (redirect of `draft` and `requires_info` users to `/register`; "Check Your Email" screen for null-password members; resend with 30 second wait)
- `POST /api/auth/set-password` and the login branch returning `403 PASSWORD_NOT_SET`
- `memberInviteEmail` template and its wiring into Add Member (24 hour link)
- welcome email moved to wizard Step 3 and its reworded template
- `src/App.tsx` route swap and the commented old route
- the later cleanup of 20 more user rows with `institution`
- the whole earlier history summarised in the compaction note at the top of the chat: certificate redesign base, `mailer.ts`, the email templates, forgot-password and reset flow, the first landing build, announcement targeting base, audit log base, KYC base and uploads, member numbers `MZ-YYYY-NNNN`, DB-driven pricing (`getTierFeeFromDb`), backups UI, and so on.

Inconsistency: the compaction note lists some items as already done that this chat shows being written for the first time (for example the KYC-to-user sync and the profile PUT whitelist, whose script printed "✓ Fix A" and so was NOT already applied at that moment). I followed the visible chat. Treat that overlap with caution.

### 7.3 Patches whose application I cannot confirm

- 2.2.6 (landing page escape repair and DB-driven prices): no output pasted.
- 2.13.3 P2 and P3 (PaymentsTab toggle removal, `getPayments(status)`): no output pasted. If they were not applied, the live Payments page had the "Show pending" toggle and all three summary cards.
- 2.16 (REGISTRATION_PAUSED on the old Register.tsx): no output pasted here.
- 2.5.2 (Login eye toggle): printed success, never seen in a screenshot.
- The "Pending" summary card removal on the Payments page was never written or run.
- That the Payments "Member" column showed names after the restart was implied by a later message but never shown in a screenshot.
- The mobile Save as PDF fix for the certificate (`@page { size: 297mm 210mm landscape; margin: 0; }`) was never applied.

### 7.4 Truncated or missing pastes

- The end of `GET /api/payments/card/return` and everything after it.
- The body of `prisma.subscription.create({ data: {...} })` in `POST /api/members`, and any lines between the fragments in A.6.
- The rest of `assertPrimePayConfigured()` and the definition of `JWT_SECRET`, `APP_BASE_URL`, `paymentLimiter`, `loginLimiter`, `requireAdmin`, `authenticateToken`, `sendEmail`, `getTierFeeFromDb`, `activateSubscription`, `checkInstitutionUpgradeEligibility`, `TierAllowedResult`.
- The two DNS TXT values that Brevo showed truncated (`brevo-code:...` and the DMARC `rua=` target). Regenerate them in Brevo.
- The full original text of `Index.tsx` (only the first 142 lines were pasted, and it was replaced).
- Several `grep` outputs show only line numbers and not full files.

### 7.5 Things I told you that were wrong or must not be trusted

- `PRIMEPAY_INTEGRATION.md` (the sandbox guide I wrote) is WRONG on API details. I wrote base URL `https://api.primepay.co.zm/v1`, Bearer auth and endpoints `/collections` and `/card-payments`. The real module (Appendix A.1) uses `https://api.primenetpay.com:9001`, header `X-Authorization: <key>`, `POST /api/v2/transaction/collect`, `GET /api/v2/transaction/fetch-status/<ref>`, card base `http://api.testcardrest.primenetpay.com` with `POST /payments/charge-request`, and status codes 300 success, 301 failed, 283 in progress, 289 unknown. Use A.1 and ignore the guide for those details. The guide's security advice (verify callback credentials, re-fetch status server-side, idempotent fulfilment) matches what the code actually does.
- While debugging the narration edit I said parts of a failed script had applied; they had not (the script wrote nothing because its assert failed first). Section 2.14 reflects the real behaviour.
- I described an earlier draft of the `/api/payments` join as applied; it was never run (section 2.13.1).
- The MISA_HANDOFF_v4.md and v5 documents (sandbox) contain statements that were true at their time but are superseded by this file.

### 7.6 Secrets and personal data

- Not reproduced here by request. Be aware that a Brevo SMTP key and an older Gmail app password were each displayed in plaintext in this chat (one in a terminal screenshot). Treat both as compromised: revoke and regenerate. I will not reproduce them.
- Real member names and email addresses appear in section 3 and 2.15 only where they were the subject of a data repair or a diagnostic. Remove them from any copy you share.
- The database contents (members, applications, payments, audit logs) and the uploaded KYC files under `uploads/documents/` are not in this chat and cannot be rebuilt from it.

### 7.7 Infrastructure not captured

nginx site config and SSL setup, PM2 startup/ecosystem config, cron jobs, MySQL user and grants, firewall, and the weekly backup mechanism the app mentions. None of these were shown in this chat.

### 7.8 Documents produced in this chat that are not server files

`MISA_Demo_Script.md`, `MISA_HANDOFF_v4.md`, `MISA_HANDOFF_v5.md`, `PRIMEPAY_INTEGRATION.md` (inaccurate, see 7.5), `MISA_MEMORY_LATEST.md`, and the rewritten WordPress membership-page HTML (to be pasted into the WordPress "Code" editor by whoever manages it). Their contents are in the chat messages where they were presented; they are not needed to rebuild the application.

---

## Appendix A. Source code that was pasted INTO this chat but not authored here

These are the only copies of base code in this chat. They are reproduced as pasted. Gaps and truncations are flagged.

### A.1 `server/src/primePayIntegration.ts` (191 lines, complete as pasted)

Not modified in this chat. This is the real module (note: PRIMEPAY_INTEGRATION.md, the sandbox guide I wrote, described different URLs and auth; trust THIS file, see section 7).

```ts
/**
 * PrimePay (PrimeNet) Payment Gateway Integration
 * Handles mobile money collections and card payments
 */

// ─── Mobile Money ───────────────────────────────────────────────────────────

export interface PrimePayCollectionRequest {
  payer_number: string;       // Mobile wallet number e.g. "260973983884"
  external_reference: string; // Unique transaction ID from our system
  payment_narration: string;  // Description shown on customer's phone
  currency: string;           // "ZMW"
  amount: string;             // Amount as string e.g. "500.00"
  account_number?: string;    // Optional reference (e.g. member ID)
}

export interface PrimePayCollectionStatusResponse {
  amount: string;
  currency: string;
  final_status: number; // 283=in progress, 300=success, 301=failed, 303=ambiguous, 289=unknown
  order_id: string;
  transaction_id: string;
  payer_number: string;
  account_number: string;
  username: string;
  password: string;
  response_code: number | string;
  response_message: string;
  narration: string;
}

// ─── Card Payments ──────────────────────────────────────────────────────────

export interface PrimePayCardRequest {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  address: string;
  external_ref: string;       // Unique external transaction ID
  narration?: string;
  currency: string;           // "ZMW" or "USD"
  amount: string;
  card_number: string;
  expiration_month: string;   // "MM"
  expiration_year: string;    // "YY"
  cvn: string;
  redirect_url: string;       // Where to redirect customer after payment
}

export interface PrimePayCardResponse {
  redirect_url?: string;      // URL to redirect customer for 3DS auth
  error?: string;
}

// ─── Shared ─────────────────────────────────────────────────────────────────

export interface PrimePayCallbackPayload {
  amount: string;
  currency: string;
  final_status: number;
  order_id: string;
  transaction_id: string;
  payer_number?: string;
  response_code: string | number;
  response_message: string;
  username: string;
  password: string;
  account_number?: string;
  narration?: string;
}

const PRIMEPAY_COLLECTION_BASE = process.env.PRIMEPAY_COLLECTION_BASE_URL || 'https://api.primenetpay.com:9001';
const PRIMEPAY_CARD_BASE = process.env.PRIMEPAY_CARD_BASE_URL || 'http://api.testcardrest.primenetpay.com';

function buildAuthHeader(apiKey: string): Record<string, string> {
  return {
    'X-Authorization': apiKey,
  };
}

/**
 * Initiate a mobile money collection request.
 * Returns true on 202 (accepted), throws on error.
 */
export const initiateCollection = async (
  payload: PrimePayCollectionRequest,
  apiKey: string
): Promise<{ accepted: boolean; message: string }> => {
  const url = `${PRIMEPAY_COLLECTION_BASE}/api/v2/transaction/collect`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeader(apiKey),
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { /* non-JSON response */ }

  if (response.status === 202) {
    return { accepted: true, message: String(body.message || 'request received for processing successfully') };
  }

  if (response.status === 400) {
    throw new Error(String(body.message || 'Bad request — check payer number or duplicate reference'));
  }
  if (response.status === 401) {
    throw new Error('PrimePay authentication failed — check credentials');
  }
  throw new Error(`PrimePay collection error (${response.status}): ${text.substring(0, 200)}`);
};

/**
 * Fetch the current status of a mobile money transaction by its external reference.
 * Returns null if the transaction is not found (404).
 */
export const fetchCollectionStatus = async (
  externalReference: string,
  apiKey: string
): Promise<PrimePayCollectionStatusResponse | null> => {
  const url = `${PRIMEPAY_COLLECTION_BASE}/api/v2/transaction/fetch-status/${encodeURIComponent(externalReference)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeader(apiKey),
    },
  });

  if (response.status === 404) return null;

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`PrimePay status check error (${response.status}): ${text.substring(0, 200)}`);
  }

  return JSON.parse(text) as PrimePayCollectionStatusResponse;
};

/**
 * Map PrimePay final_status code to our internal payment status.
 * 300 = success, 301 = failed, 283 = pending/in-progress, others = pending
 */
export const mapCollectionStatus = (finalStatus: number): 'completed' | 'failed' | 'pending' => {
  if (finalStatus === 300) return 'completed';
  if (finalStatus === 301 || finalStatus === 289) return 'failed';
  return 'pending';
};

/**
 * Initiate a card payment. Returns a redirect_url the customer must visit
 * to complete 3DS authentication. After payment, PrimePay redirects to
 * the redirect_url you supplied with ?external_ref=...&status=SUCCESSFUL/FAILED&reason=...
 */
export const initiateCardPayment = async (
  payload: PrimePayCardRequest,
  apiKey: string
): Promise<PrimePayCardResponse> => {
  const url = `${PRIMEPAY_CARD_BASE}/payments/charge-request`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeader(apiKey),
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { /* non-JSON */ }

  if (response.status === 201 || response.status === 200) {
    return { redirect_url: String(body.redirect_url || '') };
  }

  if (response.status === 401) {
    throw new Error('PrimePay card authentication failed — check credentials');
  }
  if (response.status === 400) {
    throw new Error(String(body.message || 'Invalid card payment request'));
  }
  throw new Error(`PrimePay card error (${response.status}): ${text.substring(0, 200)}`);
};
```

Other server.ts lines seen in this chat: `import { initiateCollection, fetchCollectionStatus, initiateCardPayment, mapCollectionStatus, type PrimePayCallbackPayload } from './primePayIntegration';` (line 14), `import { MEMBERSHIP_FEES } from './membershipFees';` (line 15, unused), `const PRIMEPAY_API_KEY = process.env.PRIMEPAY_API_KEY || '';`, `const PRIMEPAY_CALLBACK_USERNAME = process.env.PRIMEPAY_CALLBACK_USERNAME || '';`, `const PRIMEPAY_CALLBACK_PASSWORD = process.env.PRIMEPAY_CALLBACK_PASSWORD || '';`, and `const assertPrimePayConfigured = () => { if (!PRIMEPAY_API_KEY) { throw new Error('PrimePay API key (PRIMEPAY_API_KEY) is not configured'); } ...` (rest of that function not shown).

### A.2 Mobile money routes in `server/src/server.ts`, as pasted (state AFTER the narration edit 2.14)

```ts
// ─── PrimePay Mobile Money ───────────────────────────────────────────────────

app.post('/api/payments/mobile-money/initiate', authenticateToken, paymentLimiter, async (req, res) => {
  try {
    const { userId, amount, accountNumber, currency = 'ZMW', narration, email, tier, billingPeriod } = req.body as {
      userId: string; amount: number; accountNumber: string; currency?: string;
      narration?: string; email?: string; tier: string; billingPeriod: string;
    };

    if (!userId || !amount || !accountNumber || !tier) {
      return res.status(400).json({ error: 'userId, amount, accountNumber, and tier are required' });
    }

    assertPrimePayConfigured();

    const allowed = await assertTierAllowedForUser(userId, tier);
    if (!allowed.allowed) {
      return res.status(allowed.status).json({ error: allowed.error });
    }
    const expectedFee = await getTierFeeFromDb(tier);
    if (!expectedFee) {
      return res.status(400).json({ error: 'Invalid or inactive membership tier' });
    }
    // Associate members (media training institutions, journalists' associations, etc.)
    // pay half the fee of the category they apply for.
    const payingUser = await prisma.user.findUnique({ where: { id: userId }, select: { isAssociate: true, firstName: true, lastName: true, memberNumber: true } });
    const expectedAmount = payingUser?.isAssociate ? expectedFee.price / 2 : expectedFee.price;
    if (Number(amount) !== expectedAmount) {
      return res.status(400).json({ error: `Invalid amount for ${tier} tier${payingUser?.isAssociate ? ' (associate)' : ''}. Expected ${expectedAmount} ${expectedFee.currency}.` });
    }

    const externalRef = `MISA-${userId.slice(0, 8)}-${Date.now()}`;
    // Name (and member number, once assigned) so the payment is identifiable on PrimePay.
    const payerName = [payingUser?.firstName, payingUser?.lastName].filter(Boolean).join(' ').trim();
    const payerLabel = payingUser?.memberNumber ? `${payingUser.memberNumber} ${payerName}`.trim() : (payerName || userId.slice(0, 8));

    await initiateCollection(
      {
        payer_number: accountNumber.replace(/\D/g, '').replace(/^0/, '260'),
        external_reference: externalRef,
        payment_narration: `MISA ${payerLabel} - ${tier}`,
        currency,
        amount: amount.toString(),
        account_number: userId.replace(/-/g, '').slice(0, 16),
      },
      PRIMEPAY_API_KEY
    );

    const payment = await prisma.payment.create({
      data: {
        id: uuidv4(),
        userId,
        amount,
        currency,
        status: 'pending',
        paymentMethod: 'MobileMoney',
        transactionId: externalRef,
        description: narration || `MISA Membership - ${tier}`,
        tier,
        billingPeriod,
      }
    });

    await logAction({
      action: 'payment.initiate',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'payment',
      userId,
      userName: email || userId,
      userEmail: email || '',
      userRole: 'member',
      targetId: payment.id,
      targetType: 'payment',
      description: `Mobile money payment initiated for ${tier} (ZMW ${amount})`,
      metadata: { externalRef, accountNumber },
      severity: 'info',
    });

    res.json({
      payment,
      provider: { referenceId: externalRef },
      message: 'Payment prompt sent. Approve it on your phone.',
    });
  } catch (err) {
    console.error('Mobile money initiation error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to initiate mobile money payment' });
  }
});

app.get('/api/payments/mobile-money/status', authenticateToken, async (req, res) => {
  try {
    const { referenceId } = req.query;
    if (!referenceId) return res.status(400).json({ error: 'referenceId is required' });

    assertPrimePayConfigured();

    const primePayStatus = await fetchCollectionStatus(String(referenceId), PRIMEPAY_API_KEY);

    const payment = await prisma.payment.findFirst({ where: { transactionId: String(referenceId) } });

    if (!primePayStatus) {
      return res.json({ referenceId, status: 'pending', provider: null });
    }

    const internalStatus = mapCollectionStatus(primePayStatus.final_status);

    if (payment && payment.status !== internalStatus) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });

      if (internalStatus === 'completed' && payment.tier && payment.billingPeriod && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod, payment.id);
        } catch (err) {
          console.error('Subscription activation failed:', err);
        }
      }
    }

    res.json({
      referenceId,
      status: internalStatus,
      provider: primePayStatus,
    });
  } catch (err) {
    console.error('Mobile money status error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to fetch payment status' });
  }
});

// PrimePay mobile money callback (registered with PrimePay during onboarding)
app.post('/api/payments/mobile-money/callback', async (req, res) => {
  try {
    const data = req.body as PrimePayCallbackPayload;
    if (data.username !== PRIMEPAY_CALLBACK_USERNAME || data.password !== PRIMEPAY_CALLBACK_PASSWORD) {
      return res.status(401).json({ error: 'Invalid callback credentials' });
    }
    const externalRef = data.order_id;
    if (!externalRef) return res.status(400).json({ error: 'Missing order_id' });

    const internalStatus = mapCollectionStatus(data.final_status);

    const payment = await prisma.payment.findFirst({ where: { transactionId: externalRef } });
    if (payment) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });

      if (internalStatus === 'completed' && payment.tier && payment.billingPeriod && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod, payment.id);
        } catch (err) {
          console.error('Subscription activation from callback failed:', err);
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
```

### A.3 Card routes in `server/src/server.ts`, as pasted (TRUNCATED at the end)

The paste of lines 2312 to 2478 ended in the middle of the `GET /api/payments/card/return` handler (after `return res.redirect(\`${APP_BASE_URL}/dashboard?tab=subscription&payment=success\`);` and the closing `}` of the `if (verified)` block). The final lines of that handler, including its `catch`, are NOT in this chat.

```ts
// ─── PrimePay Card Payments ─────────────────────────────────────────────────

app.post('/api/payments/initiate-card', authenticateToken, paymentLimiter, async (req, res) => {
  try {
    const {
      userId, email, firstName, lastName, phone, address,
      membershipTier, cardNumber, expirationMonth, expirationYear, cvn,
    } = req.body as {
      userId: string; email: string; firstName: string; lastName: string;
      phone: string; address?: string; membershipTier: string;
      cardNumber: string; expirationMonth: string; expirationYear: string; cvn: string;
    };

    if (!userId || !email || !firstName || !lastName || !membershipTier || !cardNumber || !expirationMonth || !expirationYear || !cvn) {
      return res.status(400).json({ error: 'Missing required card payment fields' });
    }

    assertPrimePayConfigured();

    const tierFee = await getTierFeeFromDb(membershipTier);
    if (!tierFee) return res.status(400).json({ error: 'Invalid or inactive membership tier' });

    const allowed = await assertTierAllowedForUser(userId, membershipTier);
    if (!allowed.allowed) return res.status(allowed.status).json({ error: allowed.error });

    // Associate members pay half the category fee.
    const cardAssociateUser = await prisma.user.findUnique({ where: { id: userId }, select: { isAssociate: true } });
    const cardExpectedAmount = cardAssociateUser?.isAssociate ? tierFee.price / 2 : tierFee.price;
    const externalRef = `MISA-CARD-${userId.slice(0, 8)}-${Date.now()}`;
    const redirectUrl = `${APP_BASE_URL}/dashboard?tab=subscription&payment_ref=${externalRef}`;

    const cardResponse = await initiateCardPayment(
      {
        first_name: firstName,
        last_name: lastName,
        email,
        phone_number: phone.replace(/\D/g, '').replace(/^0/, '260'),
        address: address || 'Zambia',
        external_ref: externalRef,
        narration: `MISA ${tierFee.name} - Annual Membership`,
        currency: 'ZMW',
        amount: cardExpectedAmount.toString(),
        card_number: cardNumber.replace(/\s/g, ''),
        expiration_month: expirationMonth,
        expiration_year: expirationYear,
        cvn,
        redirect_url: redirectUrl,
      },
      PRIMEPAY_API_KEY
    );

    const payment = await prisma.payment.create({
      data: {
        id: uuidv4(),
        userId,
        amount: cardExpectedAmount,
        currency: 'ZMW',
        status: 'pending',
        paymentMethod: 'Card',
        transactionId: externalRef,
        description: `${tierFee.name} - Annual Membership`,
        tier: membershipTier,
        billingPeriod: 'yearly',
      }
    });

    await logAction({
      action: 'payment.initiate',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
      category: 'payment',
      userId,
      userEmail: email,
      userRole: 'member',
      targetId: payment.id,
      targetType: 'payment',
      userName: `${firstName} ${lastName}`,
      description: `Card payment initiated for ${tierFee.name} (ZMW ${tierFee.price})`,
      metadata: { externalRef },
      severity: 'info',
    });

    res.json({
      payment,
      redirectUrl: cardResponse.redirect_url,
      externalRef,
      amount: tierFee.price,
      currency: 'ZMW',
    });
  } catch (err) {
    console.error('Card payment initiation error:', err);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to initiate card payment' });
  }
});

// PrimePay card payment callback (registered with PrimePay during onboarding)
app.post('/api/payments/card/callback', async (req, res) => {
  try {
    const data = req.body as PrimePayCallbackPayload;
    if (data.username !== PRIMEPAY_CALLBACK_USERNAME || data.password !== PRIMEPAY_CALLBACK_PASSWORD) {
      return res.status(401).json({ error: 'Invalid callback credentials' });
    }
    const externalRef = data.order_id;
    if (!externalRef) return res.status(400).json({ error: 'Missing order_id' });

    const internalStatus = data.final_status === 300 ? 'completed' : 'failed';

    const payment = await prisma.payment.findFirst({ where: { transactionId: externalRef } });
    if (payment) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: internalStatus } });

      if (internalStatus === 'completed' && payment.tier && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod || 'yearly', payment.id);
        } catch (err) {
          console.error('Subscription activation from card callback failed:', err);
        }
      }
    }

    res.status(200).json({ received: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

// Handle redirect back from PrimePay card payment page
app.get('/api/payments/card/return', async (req, res) => {
  try {
    const { external_ref, status } = req.query;
    if (!external_ref) {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&error=missing_ref`);
    }

    // SECURITY: never trust the URL status param to activate a paid membership.
    // Verify the real status server-side with PrimePay before any activation.
    const payment = await prisma.payment.findFirst({ where: { transactionId: String(external_ref) } });
    if (!payment) {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&error=unknown_ref`);
    }

    // If a trusted callback already completed this payment, just reflect it.
    if (payment.status === 'completed') {
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=success`);
    }

    let verified = false;
    try {
      const statusResp = await fetchCollectionStatus(String(external_ref), PRIMEPAY_API_KEY);
      verified = !!statusResp && Number(statusResp.final_status) === 300;
    } catch (e) {
      console.error('PrimePay return verification failed:', e);
      // Do not activate on verification error; let the callback settle it.
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=pending`);
    }

    if (verified) {
      await prisma.payment.update({ where: { id: payment.id }, data: { status: 'completed' } });
      if (payment.tier && !payment.subscriptionId) {
        try {
          await activateSubscription(payment.userId, payment.tier, payment.billingPeriod || 'yearly', payment.id);
        } catch (err) {
          console.error('Subscription activation on return failed:', err);
        }
      }
      return res.redirect(`${APP_BASE_URL}/dashboard?tab=subscription&payment=success`);
    }
    // ... PASTE ENDED HERE. The remainder of this handler is NOT in this chat.
```

### A.4 `assertTierAllowedForUser` in `server/src/server.ts` (ASSEMBLED from three overlapping pastes; shown with the pre-C23-patch-2 `'institution'` strings)

After patch 2 in section 2.7 the three `'institution'` string comparisons below become `'institutional'`.

```ts
const assertTierAllowedForUser = async (userId: string, tier: string): Promise<TierAllowedResult> => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, membershipCategory: true, registrationStatus: true }
  });
  if (!user) {
    return { allowed: false, status: 404, error: 'User not found' } satisfies TierAllowedResult;
  }
  if (user.role === 'admin') {
    return { allowed: true } satisfies TierAllowedResult;
  }
  // Strictly gate based on KYC approval
  if (user.registrationStatus !== 'approved') {
    return {
      allowed: false,
      status: 403,
      error: 'KYC registration not approved. Please wait for administrator approval before subscribing.'
    } satisfies TierAllowedResult;
  }
  if (user.membershipCategory === 'institutional' && tier !== 'institution') {
    return {
      allowed: false,
      status: 400,
      error: 'Institutional members can only subscribe to institutional tier'
    } satisfies TierAllowedResult;
  }
  if ((user.membershipCategory === 'individual' || !user.membershipCategory) && tier === 'institution') {
    const eligibility = await checkInstitutionUpgradeEligibility(userId);
    if (!eligibility.eligible) {
      return {
        allowed: false,
        status: 400,
        error: eligibility.reason
      } satisfies TierAllowedResult;
    }
  }
  // Individuals must pay for EXACTLY their assigned tier.
  // Tiers reflect experience and are assigned by MISA; upgrades are admin-only.
  if (
    (user.membershipCategory === 'individual' || !user.membershipCategory) &&
    tier !== 'institution'
  ) {
    const assigned = await prisma.user.findUnique({
      where: { id: userId },
      select: { membershipTier: true },
    });
    const assignedTier = (assigned?.membershipTier || '').toLowerCase();
    if (!assignedTier) {
      return {
        allowed: false,
        status: 400,
        error: 'No membership tier has been assigned to your account yet. Please contact MISA.',
      } satisfies TierAllowedResult;
    }
    if (assignedTier !== tier.toLowerCase()) {
      return {
        allowed: false,
        status: 403,
        error: `You are assigned the ${assignedTier} tier and can only pay for that tier. Tier changes are handled by MISA administrators.`,
      } satisfies TierAllowedResult;
    }
  }
  return { allowed: true } satisfies TierAllowedResult;
};
```

### A.5 `DEFAULT_TIERS` seed and `ensureDefaultTiers` as pasted (before patch 1 of section 2.7)

```ts
// Announcements API
// ==================== MEMBERSHIP CONFIG ====================
const DEFAULT_TIERS = [
  { tier: 'bronze', name: 'Bronze', price: 200, billingPeriod: 'yearly', features: JSON.stringify(['Under 5 years experience with MISA Zambia','Member directory access','Basic event registration','Email notifications','Community forum access','Access to legal defense fund','Networking with local and international bodies']) },
  { tier: 'silver', name: 'Silver', price: 300, billingPeriod: 'yearly', features: JSON.stringify(['5-9 years experience with MISA Zambia','All Bronze features','Priority event registration','Monthly newsletter','Discount on workshops','Member badge','Voting rights at AGM']) },
  { tier: 'gold',   name: 'Gold',   price: 500, billingPeriod: 'yearly', features: JSON.stringify(['More than 10 years experience with MISA Zambia','All Silver features','Exclusive events access','1-on-1 mentorship','Premium support','Annual conference ticket','NGC election eligibility']) },
  { tier: 'student', name: 'Student', price: 100, billingPeriod: 'yearly', features: JSON.stringify(['Half price of applicable tier','Student networking events','Mentorship programs','Internship opportunities','Educational resources','Access to legal defense fund']) },
  { tier: 'institution', name: 'Associate / Institution', price: 1000, billingPeriod: 'yearly', features: JSON.stringify(['Half price of applicable membership category','Media training institutions & journalists associations','Organisations sharing MISA Zambia values','Corporate branding','Advisory services','Partner networking events','Unlimited team member access']) },
];
async function ensureDefaultTiers() {
  for (const t of DEFAULT_TIERS) {
    await (prisma as any).membershipconfig.upsert({
      where: { tier: t.tier },
      update: {},
      create: { id: uuidv4(), ...t, updatedAt: new Date() }
    });
  }
}
ensureDefaultTiers();
// GET all membership tiers config (public)
// Certificate signatory configuration
```

Known fragility seen in logs: `ensureDefaultTiers()` is called at module load with no retry. If MySQL is not ready at boot it throws `PrismaClientInitializationError: Can't reach database server at 127.0.0.1:3306` and the process dies (PM2 restarts it). Not fixed.

### A.6 Fragments of the whitelisted `POST /api/members` route (authored outside this chat; INCOMPLETE)

Pasted pieces, in the order they appeared in the file. Lines between the fragments, including the body of `prisma.subscription.create({ data: { ... } })`, are NOT in this chat.

```ts
const MEMBER_CREATE_FIELDS = [
  'email', 'firstName', 'lastName', 'phone', 'address', 'city', 'country', 'postalCode',
  'province', 'district', 'organization', 'jobTitle', 'gender', 'nrcNumber',
  'employmentStatus', 'currentEmployer', 'employerAddress', 'areasOfSpecialization',
  'professionalQualifications', 'supervisorName', 'supervisorPosition', 'supervisorPhone',
  'supervisorEmail', 'emergencyContactName', 'emergencyContactPhone',
  'preferredCommunication', 'avatar', 'membershipCategory', 'isAssociate', 'role',
] as const;
app.post('/api/members', authenticateToken, async (req, res) => {
  try {
    const body = req.body as Record<string, unknown>;
    if (!body.email || !body.firstName || !body.lastName) {
      return res.status(400).json({ error: 'email, firstName and lastName are required' });
    }
    if (!body.membershipTier || String(body.membershipTier).trim() === '') {
      return res.status(400).json({ error: 'membershipTier is required' });
    }
    const data: Record<string, unknown> = { id: uuidv4() };
    for (const key of MEMBER_CREATE_FIELDS) {
      if (body[key] !== undefined && body[key] !== '') data[key] = body[key];
    }
    data.email = String(body.email).toLowerCase().trim();
    data.membershipTier = String(body.membershipTier);
    data.membershipStatus = 'pending';
    data.registrationStatus = 'approved';
    // dateOfBirth: DateTime? column - an empty string from a blank date input breaks
    // Prisma's type coercion (needs null or a real date, never ""). This was the bug.
    if (body.dateOfBirth && String(body.dateOfBirth).trim() !== '') {
      const dob = new Date(String(body.dateOfBirth));
      if (!isNaN(dob.getTime())) data.dateOfBirth = dob;
    }
    const newMember = await prisma.user.create({ data: data as Prisma.userCreateInput });
    // Log the action
    await logAction({
      action: 'member.create',
      category: 'member',
      userId: req.body.adminId || 'system', // Use adminId from request if available, fallback to system
      userName: req.body.adminName || 'System',
      userEmail: req.body.adminEmail || 'system@example.com',
      userRole: 'admin',
      targetId: newMember.id,
      targetType: 'member',
      targetName: `${newMember.firstName} ${newMember.lastName}`,
      description: `Manually created member ${newMember.firstName} ${newMember.lastName}`,
      severity: 'info'
    });
    // Also create an initial subscription for manually added members
    if (newMember.membershipTier) {
      const endDate = new Date();
      endDate.setFullYear(endDate.getFullYear() + 1);
      await prisma.subscription.create({
        data: {
          /* ... fields NOT in this chat ... */
        }
      });
      await logAction({
        action: 'subscription.create',
        category: 'subscription',
        userId: req.body.adminId || 'system',
        userName: req.body.adminName || 'System',
        userEmail: req.body.adminEmail || 'system@example.com',
        userRole: 'admin',
        targetId: newMember.id,
        targetType: 'member',
        targetName: `${newMember.firstName} ${newMember.lastName}`,
        description: `Created initial complimentary subscription (${newMember.membershipTier}) for ${newMember.firstName} ${newMember.lastName}`,
        severity: 'info'
      });
    }
    res.json(newMember);
  } catch (err) {
    /* see section 2.15 for the final catch block */
  }
});
```

The pasted view of lines 899 to 913 of this route was taken BEFORE my catch-block patches; the first part of the paste ("const body = req.body ...") and the `data.membershipStatus...` part came from two different `sed` ranges, so the exact line between `data.membershipTier = String(body.membershipTier);` and `data.membershipStatus = 'pending';` is assumed adjacent.

### A.7 Original `GET` and `POST /api/announcements` as pasted

```ts
app.get('/api/announcements', async (req, res) => {
  try {
    const { target, userId } = req.query;
    let filter: Prisma.announcementWhereInput = {};
    if (userId) {
      // For a specific user, show announcements that are:
      // 1. Sent to 'all'
      // 2. Sent to their specific category (individual/institutional)
      // 3. Specifically targeted to them via announcementrecipient
      const user = await prisma.user.findUnique({
        where: { id: String(userId) },
        select: { membershipCategory: true }
      });

      filter = {
        OR: [
          { target: 'all' },
          ...(user?.membershipCategory ? [{ target: user.membershipCategory }] : []),
          { recipients: { some: { userId: String(userId) } } }
        ]
      };
    } else if (target) {
      filter = { target: String(target) };
    }
    const announcements = await prisma.announcement.findMany({
      where: filter,
      orderBy: { createdAt: 'desc' },
      include: {
        sender: {
          select: { firstName: true, lastName: true, avatar: true }
        }
      }
    });
    res.json(announcements);
```
(The paste ended at `res.json(announcements);`; the `catch` and closing of that handler were not shown.)

```ts
app.post('/api/announcements', requireAdmin, async (req, res) => {
  try {
    const { title, content, target, senderId, recipientIds } = req.body;
    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const announcementId = uuidv4();
    const newAnnouncement = await prisma.announcement.create({
      data: {
        id: announcementId,
        title,
        content,
        target: target || 'all',
        senderId: senderId || null,
        ...(target === 'custom' && recipientIds && Array.isArray(recipientIds) ? {
          recipients: {
            create: recipientIds.map((uid: string) => ({
              id: uuidv4(),
              userId: uid
            }))
          }
        } : {})
      },
      include: {
        recipients: true
      }
    });

    res.json(newAnnouncement);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
```

### A.8 Original `logAction` (before C16 and C17), as pasted

```ts
const logAction = async (params: {
  action: string;
  category: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  targetId?: string;
  targetType?: string;
  targetName?: string;
  description: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
  severity?: string;
}) => {
  try {
    return await prisma.auditlog.create({
      data: {
        id: uuidv4(),
        ...params,
        metadata: (params.metadata || {}) as Prisma.InputJsonValue,
        timestamp: new Date(),
        severity: params.severity || 'info'
      }
    });
  } catch (err) {
    console.error('Failed to create audit log:', err);
    return null;
  }
};
```

### A.9 Original `model auditlog` in `schema.prisma` (before C15), as pasted

```prisma
model auditlog {
  id          String   @id
  action      String
  category    String
  userId      String
  userName    String
  userEmail   String
  userRole    String
  targetId    String?
  targetType  String?
  targetName  String?
  description String   @db.Text
  ipAddress   String?
  userAgent   String?  @db.Text
  metadata    Json?
  timestamp   DateTime @default(now())
  severity    String   @default("info")

  user        user     @relation(fields: [userId], references: [id])

  @@index([userId], map: "AuditLog_userId_fkey")
  @@index([timestamp], map: "AuditLog_timestamp_idx")
}
```
(The `grep` output showing the rest of the file also shows `@@index` lines continuing; the closing brace shown in a separate paste.)

### A.10 `src/pages/Register.tsx` as pasted (state after the eye toggle 2.5.3 and the catch patch 2.12.1; BEFORE the pause patch 2.16)

```tsx
import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Building2, Mail, Lock, User, Phone, Building, Eye, EyeOff } from 'lucide-react';

const Register = () => {
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [formData, setFormData] = useState({
    accountType: 'individual' as 'individual' | 'institutional' | 'student',
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
    organization: '',
  });
  const [error, setError] = useState('');
  const { register, isLoading } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    try {
      await register({
        accountType: formData.accountType,
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        phone: formData.phone,
        organization: formData.organization,
      });
      navigate('/dashboard');
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      // The server returns a clear message for a duplicate email (409). Surface it,
      // and steer the user to sign in / reset rather than retrying the same email.
      if (/already exists|409/i.test(raw)) {
        setError('An account with this email already exists. Please sign in, or use \'Forgot password?\' on the login page if you have forgotten your details.');
      } else if (raw && !/^\s*$/.test(raw) && !/failed to fetch/i.test(raw)) {
        setError(raw);
      } else {
        setError('Registration failed. Please check your connection and try again.');
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 p-4">
      <Card className="w-full max-w-md shadow-xl">
        <CardHeader className="space-y-4 text-center">
          <div className="mx-auto w-16 h-16 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg">
            <Building2 className="w-8 h-8 text-white" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold text-gray-900">Register as a Member</CardTitle>
            <CardDescription className="text-gray-600 mt-2">
              Join our community and unlock exclusive benefits
            </CardDescription>
          </div>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex bg-slate-100 p-1 rounded-lg mb-2">
              <button
                type="button"
                onClick={() => setFormData({...formData, accountType: 'individual', organization: ''})}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                  formData.accountType === 'individual'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Individual
              </button>
              <button
                type="button"
                onClick={() => setFormData({...formData, accountType: 'institutional'})}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                  formData.accountType === 'institutional'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Organization
              </button>
              <button
                type="button"
                onClick={() => setFormData({...formData, accountType: 'student', organization: ''})}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${
                  formData.accountType === 'student'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Student
              </button>
            </div>

            {formData.accountType === 'institutional' && (
              <div className="space-y-2">
                <Label htmlFor="organization" className="text-gray-700">Organization Name</Label>
                <div className="relative">
                  <Building className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    id="organization"
                    name="organization"
                    placeholder="Your Company / Institution"
                    value={formData.organization}
                    onChange={handleChange}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="firstName" className="text-gray-700">
                  {formData.accountType === 'institutional' ? 'Contact First Name' : 'First Name'}
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    id="firstName"
                    name="firstName"
                    placeholder="John"
                    value={formData.firstName}
                    onChange={handleChange}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" className="text-gray-700">
                  {formData.accountType === 'institutional' ? 'Contact Last Name' : 'Last Name'}
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <Input
                    id="lastName"
                    name="lastName"
                    placeholder="Doe"
                    value={formData.lastName}
                    onChange={handleChange}
                    className="pl-10 h-11"
                    required
                  />
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email" className="text-gray-700">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  className="pl-10 h-11"
                  required
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone" className="text-gray-700">Phone Number</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  placeholder="+1-555-0123"
                  value={formData.phone}
                  onChange={handleChange}
                  className="pl-10 h-11"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-gray-700">Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="password"
                  name="password"
                  type={showPw ? 'text' : 'password'}
                  placeholder="********"
                  value={formData.password}
                  onChange={handleChange}
                  className="pl-10 pr-10 h-11"
                  required
                />
                <button type="button" onClick={() => setShowPw(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-gray-700">Confirm Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirm ? 'text' : 'password'}
                  placeholder="********"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  className="pl-10 pr-10 h-11"
                  required
                />
                <button type="button" onClick={() => setShowConfirm(v => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showConfirm ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button
              type="submit"
              className="w-full h-11 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium shadow-lg"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating account...
                </>
              ) : (
                'Register as a Member'
              )}
            </Button>
            <div className="text-center text-sm text-gray-600">
              Already have an account?{' '}
              <Link to="/login" className="text-blue-600 hover:text-blue-700 font-medium">
                Sign in
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};

export default Register;
```


---

## Appendix B. The v6 handoff you uploaded (from another chat), as uploaded

It describes, but does not contain code for, the wizard, set-password flow and email overhaul.

```markdown
# MISA Zambia Membership Platform — Handoff v6

**Live system:** misamembership.online
**Stack:** React/Vite/TypeScript frontend + Node/Express/Prisma/MySQL backend
**Server access:** user runs commands via SSH and pastes output — Claude has no direct access. Always give copy-pasteable bash/SQL, wait for pasted output, then act.
**Two admins:** Micheal Njobvu (par@misazambia.org.uk), Clare Tembo (pacb@misazambia.org.uk)
**Backup location:** `~/pre-wizard-backup-20260902/` (src, server-src, DB dump)

## Working conventions
- **LIVE production system with real members and real payments.** Always `mysqldump` before schema changes or bulk data ops. Never destructive SQL without confirmation.
- User pastes terminal output after each command — build next command based on actual output, don't assume.
- Prefer surgical python3 edits (`assert count==1` patterns) over whole-file rewrites.
- Backend changes: `npm run build` then `pm2 restart misa-server` (restart required).
- Frontend changes: `npm run build` (deploys immediately, no restart).
- Python find-and-replace "anchor found 0x" = whitespace mismatch — `cat -A` or `sed -n` to inspect before retrying.
- No git repo on server. Backups are manual file copies. Worth setting up git eventually.
- Database has mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_0900_ai_ci`) — use hardcoded strings in SQL, avoid `SET @var` patterns.

## Completed — previous sessions (v5 and earlier)
1. **Tier-key bug:** `institution` vs `institutional` typo eradicated across codebase and database (code fixed earlier, DB records cleaned this session — 20 rows corrected).
2. **Registration duplicate-email handling** — clear error instead of generic failure.
3. **Admin Payments view** — member name, amount, method, status, transaction ID. PrimePay narration includes member name.
4. **Email migrated from Gmail to Brevo** — domain authenticated (DKIM, DMARC). Sender: `noreply@misamembership.online`.
5. **Add New Member (admin)** — P2002 duplicate detection with clear 409 error. Server-side Prisma error logging.

## Completed — this session (v6, Sep 2 2026)

### 6. Registration wizard (was open item #2)
**Problem:** Old flow was two steps — Register.tsx created account, then Dashboard showed "Submit KYC" link to KycApplicationForm.tsx. Most people registered but never returned for KYC (85 accounts still in `draft` status).

**Solution:** 3-step registration wizard (`src/pages/RegistrationWizard.tsx`, ~1025 lines):
- **Step 1:** Account basics (name, email, password, category: Individual/Student/Organisation)
- **Step 2:** Category-specific KYC (personal/employment/supervisor for individual/student; institution details/contacts for institutional; province/district for all). Step 2 adapts completely based on category selected in Step 1.
- **Step 3:** Document uploads (category-specific required docs) + consent + submit

Key behaviors:
- Account created on Step 1 (existing `/api/auth/register` route)
- Step 2 data saved to `localStorage` — survives page refresh/connection drops on patchy mobile
- Login with `registrationStatus='draft'` or `'requires_info'` → redirected to `/register`, resumes at last step
- Final submit reuses existing `/api/applications`, `/api/documents/upload`, `/api/members/:id` routes
- Compliance validation (restricted occupations, state media) enforced server-side, violations surfaced in wizard
- Old Register.tsx kept intact as rollback (commented route in App.tsx, `REGISTRATION_PAUSED` flag)
- Step 1 UI widened to max-w-2xl with side-by-side fields (email+phone, password+confirm) for desktop

**Files changed:**
- `src/pages/RegistrationWizard.tsx` — NEW
- `src/App.tsx` — `/register` route swapped (old commented as backup)
- `src/pages/Login.tsx` — draft/requires_info users redirect to `/register`; set-password UI for null-password members
- `src/pages/Register.tsx` — UNCHANGED, kept as rollback option

**Rollback:** In App.tsx swap route back to `<Register />`, run `npm run build`.

### 7. Set-password flow for admin-added members (was open item #3)
**Problem:** Admin-added members have `password = NULL`. Login showed "Invalid credentials" — no way to activate account.

**Solution:** Secure token-based flow:
- Login detects null password → returns `403 PASSWORD_NOT_SET`
- Frontend auto-sends reset email (reuses forgot-password infrastructure)
- Shows "Check Your Email" screen with mail icon + resend button
- Member clicks link → `/reset-password?token=xxx` → sets password securely
- Cannot hijack account by just knowing email (no inline password form)

**Backend additions:**
- `POST /api/auth/set-password` route (validates token, hashes password, returns JWT for auto-login)
- Login route checks null password before requiring password field
- Login returns `403 PASSWORD_NOT_SET` (distinct from `401 Invalid credentials`)

### 8. Email system overhaul
**Changes made:**
- Welcome email moved from registration Step 1 to Step 3 application submit (no longer fires mid-wizard)
- Welcome email template updated — says "application submitted, under review" (removed old "next step is KYC" text)
- `memberInviteEmail` wired into Add Member route — admin-added members automatically receive invite with 24hr "Set my password" link
- Login null-password flow sends reset email (secure token) instead of showing inline password form
- Announcement emails confirmed working (already wired at line ~3404 of server.ts)

**Complete email inventory:**

| Template | Trigger | Notes |
|---|---|---|
| `welcomeEmail` | Wizard Step 3 submit | "Application submitted, under review" |
| `memberInviteEmail` | Admin adds member via Add Member | 24hr setup link, auto-sent |
| `passwordResetEmail` | Forgot password / null-password login | 1hr expiry token |
| `applicationApprovedEmail` | Admin approves application | Tells member to log in and pay |
| `applicationRejectedEmail` | Admin rejects application | Includes rejection reason |
| `infoRequestedEmail` | Admin requests more info | Links to dashboard |
| `applicationUnderReviewEmail` | Admin marks under review | Status notification |
| `paymentReceiptEmail` | Payment confirmed via PrimePay | Shows tier, amount, member ID |
| `announcementEmail` | Admin sends announcement | Broadcasts to target members |

### 9. Data cleanup
- Fixed 20 user records with `membershipTier = 'institution'` → `'institutional'` (legacy typo from before code fix). Zero remaining.

## Current system state (Sep 2 2026)
- **241 total users** (2 admins, 239 members)
- 147 approved, 85 draft (old flow — will resume at wizard Step 2 on next login), 7 under review, 1 submitted, 1 requires_info
- Registration wizard live at `/register`
- All existing features (login, dashboard, payments, certificates, admin panel, announcements) unaffected and verified working

## Open items

### 1. Email not reaching misazambia.org.uk
Admin Micheal Njobvu's own domain. Brevo shows Sent → Delivered → "First opening" same minute = automated security scanner intercepting before human sees it (common with Microsoft 365 Safe Links). **Next step:** ask whoever manages misazambia.org.uk email what platform it runs on, check quarantine/security hold (not just Spam folder).

### 2. 85 draft members from old flow
Already have accounts but never completed KYC under the old two-step system. On next login they'll be automatically redirected to the wizard at Step 2. No manual action needed. Consider sending a bulk email campaign inviting them back to complete registration now that the process is streamlined.

### 3. No git repository
All changes are direct edits on the live server with manual file backups. Worth setting up git for safer deployments, branching, and rollback.

### 4. Database collation mismatch
MySQL has mixed collations (`utf8mb4_unicode_ci` vs `utf8mb4_0900_ai_ci`). Causes errors when using `SET @var` in SQL queries (collation comparison fails). Workaround: use hardcoded strings instead of variables. Worth standardizing collation across all tables in a maintenance window.

### 5. Frontend bundle size
Vite build warns about 866KB JS bundle exceeding 500KB limit. Consider code-splitting with dynamic `import()` for routes (dashboard, wizard, admin panels) if page load performance becomes an issue.

## Reference
- **Zambia locations:** 10 provinces / 116 districts in `src/constants/zambia.ts` (single source of truth — add new districts here)
- **Membership tiers:** bronze/silver/gold/student/institutional/associate — DB-driven via `membershipconfig` table. Check `getTierFeeFromDb` pattern before adding tier logic.
- **PrimePay integration:** Full reusable guide (mobile money + card flows, `primePayIntegration.ts` module, callback verification) written in a previous session — ask the user if they still have that file.
- **Server:** PM2-managed Node process `misa-server` on port 3002. Logs: `pm2 logs misa-server` or `/root/.pm2/logs/misa-server-*.log`.
- **SMTP:** Brevo credentials in `server/.env` (SMTP_HOST/PORT/USER/PASS/FROM).
```
