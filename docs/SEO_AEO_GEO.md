# SEO, answer-engine and AI-search readiness, plus web compliance (Step 14)

> **Paths:** the project is split into `frontend/` and `backend/`. File names below are relative to `frontend/` (for example `src/content/membership.json` is `frontend/src/content/membership.json`) except `deploy/`, which is at the project root. Run the checks from the project root with `npm run check:seo` and `npm run sync:seo`.

**Verified here:** `npm run check:seo` (no server needed) passes: 7 pages, 8 sitemap URLs, 9 FAQs. It checks titles,
descriptions, canonicals, one H1, JSON-LD validity, image alt text, internal links, sitemap targets, robots rules,
noindex on private screens, price/contact parity with the single content source, security.txt, social image size and the
nginx rules. I also broke three things on purpose (a price, a robots rule, stale structured data) and it caught all three.
**Not verified (needs the deployed site or an account):** real search results, Core Web Vitals, rich-result tests,
HTTP headers from nginx, phone layouts. Nothing here promises rankings, indexing or AI citations.

Status words: **Fixed** (done, checked as far as stated) · **Compliant** (nothing needed) · **External** (needs the live
site or an account) · **Attention** (needs a person's decision or more work).

## A. SEO
| # | Item | Status | Detail |
|---|------|--------|--------|
| 1 | Noindex | Fixed | Login, password reset, dashboard and 404 are `noindex` (meta tag via `usePageMeta` and, after deploy, an `X-Robots-Tag` header from nginx). Public pages are indexable. Not blocked in robots.txt on purpose, so crawlers can read the noindex. Header: External |
| 2 | Titles | Fixed | Unique, 10-70 characters, checked |
| 3 | Descriptions | Fixed | Unique, 50-165 characters, checked |
| 4 | Image alt | Fixed | Every static image has alt; app logo alt present |
| 5 | Core Web Vitals | Fixed in code / External to measure | Screens load on demand (home page no longer downloads the dashboard), shared libraries in their own files, gzip, cache rules, logo sized (no layout shift), favicon 90 KB to 2 KB. Measure with PageSpeed Insights after deploy |
| 6 | Sitemap | Fixed | `/sitemap.xml`, 8 canonical URLs, each resolves. Submit in Search Console: External |
| 7 | Open Graph | Fixed | title, description, url, image (1200x630, 61 KB), twitter card |
| 8 | Broken links | Fixed | Static pages checked; stray public `/earnings` "coming soon" page removed |
| 9 | Heading order | Compliant | One H1 per page, H2/H3 in order |
| 10 | Backlinks | Attention | Plan below. This is outreach, not code |
| 11 | URL slugs | Compliant | Existing URLs unchanged; new pages `/privacy/`, `/terms/`, `/cookies/`, `/refunds/`, `/accessibility/`, `/contact/` |
| 12 | Internal links | Fixed | Footer on every page, FAQ links, About and Contact, policies cross-linked |
| 13 | Canonical | Fixed | Every page; www redirects to the bare domain; `/privacy` redirects to `/privacy/` |
| 14 | HTTPS | Fixed in config / External | HSTS, certbot `--redirect`. Verify with the commands below after deploy |
| 15 | Image optimisation | Fixed | Nothing else heavy to compress; footer logo lazy-loaded |
| 16 | Schema | Fixed / External | Organization (NGO), WebSite, WebPage, FAQPage on the home page; BreadcrumbList on policy pages; Organization contact on Contact. All valid JSON. Run Google's Rich Results Test after deploy. FAQ rich results are limited by Google, so no promise |
| 17 | Search Console | External | Steps below |
| 18 | Single H1 | Fixed | Checked |
| 19 | robots.txt | Fixed | Allows public pages, blocks `/api/` and `/uploads/`, references the sitemap, AI crawler choices below |
| 20 | Mobile | Attention | Static pages are responsive (tables scroll). The React screens were not tested on devices |

## B. Answer engines (AEO)
Nine plain-language FAQs (cost, documents, eligibility, who is excluded, safety of data, contact, plus the original four)
are visible on the page, copied into the structured data, and present as plain text for crawlers that do not run
JavaScript (the `<noscript>` copy in `index.html`). Answers start with the fact, then the detail. The About section says
who MISA Zambia is, in one place, with the official site linked. All of it comes from one file
(`src/content/membership.json`), so the page, the structured data and the plain-text copy cannot disagree, and the
checker fails if a fee in the cost answer drifts. Status: **Fixed**. Conversational phrasing: the FAQ questions are written as people ask them.

## C. Generative engines (GEO)
| Item | Status | Detail |
|------|--------|--------|
| Entity clarity, consistent facts | Fixed | Name, address, phone, email and social profiles come from `src/content/organisation.json`, taken from MISA Zambia's own contact page. The checker enforces them |
| Machine-readable content | Fixed | Static HTML pages and the plain-text copy; nothing important lives only in images |
| Crawler access | Fixed | Deliberate policy in robots.txt: **allowed** OAI-SearchBot, Claude-SearchBot, PerplexityBot (they index pages so they can be cited); **not allowed** GPTBot, ClaudeBot, CCBot, Google-Extended, Applebot-Extended, Bytespider (model-training crawlers). MISA can change this in one file. User-triggered fetchers follow the general rules |
| `llms.txt` | Fixed | Added as a short summary. No major engine has confirmed it uses it |
| Authoritative, original content | Attention | This platform is transactional. Original research and news belong on MISA Zambia's main site, linked from here |
| Freshness | Attention | "Last updated" dates and sitemap dates are set; someone must update them when policies or fees change |
| Reputation, citations | Attention | Plan below |
| Measuring AI visibility | Attention | Baseline routine below |

## Backlinks (earned, not bought)
Already in place: MISA Zambia's official site (zambia.misa.org) links to this platform under Membership.
Next: (1) make that link text descriptive ("Apply for MISA Zambia membership online") and add it on the official home page;
(2) the regional MISA site's Zambia chapter page; (3) MISA Zambia's Facebook, X and YouTube profiles and pinned posts;
(4) partner organisations that already list MISA Zambia (for example FES Zambia); (5) journalism and media-studies
departments of Zambian universities and colleges, in their student resources; (6) institutional members, who can show a
"MISA Zambia member" badge linking back; (7) the media directory on the official site.

## Search Console, Bing and checks after deploy
1. Search Console: add the property `https://misamembership.online` by DNS TXT (works for any host). Submit `https://misamembership.online/sitemap.xml`.
   Inspect the home page, `/register` and `/privacy/` and request indexing. Then import the site into Bing Webmaster Tools.
2. After deploy, run:
```
curl -sI https://misamembership.online/dashboard | grep -i x-robots-tag      # noindex, nofollow
curl -s -o /dev/null -w "%{http_code}\n" https://misamembership.online/privacy          # 301
curl -s -o /dev/null -w "%{http_code}\n" https://misamembership.online/not-a-page       # 404
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://www.misamembership.online/   # 301 to the bare domain
curl -s https://misamembership.online/robots.txt | head -5
curl -sI https://misamembership.online/ | grep -iE "strict-transport|content-security|content-encoding"
```
3. AI visibility baseline (monthly, by hand): ask ChatGPT, Perplexity, Claude and Google AI Overviews the same ten
   questions ("How do I join MISA Zambia?", "How much is MISA Zambia membership?", "What documents do I need for MISA Zambia
   membership?", ...) and record whether the platform is cited and whether the answer is correct. Referrals and crawler
   visits from the nginx log: `grep -cE "chatgpt.com|perplexity.ai|claude.ai|gemini.google.com" /var/log/nginx/access.log` and
   `grep -E "OAI-SearchBot|Claude-SearchBot|PerplexityBot|Googlebot|bingbot" /var/log/nginx/access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head`.

## Web compliance (not legal advice: have a Zambian lawyer review before launch)
| Requirement | Status | Detail |
|-------------|--------|--------|
| Privacy Policy | Fixed | `/privacy/`: controller, data collected, purposes, sharing (hosting, Brevo, PrimePay, mobile networks), processing outside Zambia, security, rights, complaint route |
| Terms of Use | Fixed | `/terms/`: eligibility (as already stated on the site), accounts, fees, acceptable use, suspension, governing law (Zambia, **confirm**) |
| Payments and refunds | Fixed | `/refunds/`. The refund sentence is MISA's own wording from the existing FAQ. **That FAQ says a fee is refunded if an application is rejected, but members pay only after approval: MISA should reconcile it** |
| Cookies and storage | Fixed | `/cookies/`: no cookies are set anywhere (checked), no trackers, three local-storage items listed. No consent banner is needed while that stays true; add one before adding analytics |
| Accessibility | Fixed | `/accessibility/`: aims for WCAG 2.1 AA, lists limits honestly. **No formal audit has been done** |
| Contact and identity | Fixed | `/contact/` and footer, from MISA's own contact page |
| Consent wording | Fixed | The application consent now names the Privacy Policy and processing on servers outside Zambia; sign-up links the Terms |
| Email footer | Fixed | Says why the email was sent and links the Privacy Policy |
| security.txt | Fixed | `/.well-known/security.txt`, expires 2027-12-06. Renew yearly |
| Register as data controller with the Office of the Data Protection Commissioner | Attention (MISA) | Research indicates the Data Protection Act, 2021 requires controllers to register. MISA must confirm and do this |
| Appoint a Data Protection Officer | Attention (MISA) | Reported as a requirement under the Act; MISA to confirm |
| Breach notification process | Attention (MISA) | Reported 24-hour notice to the Commissioner; needs a written procedure |
| Where data is stored | Attention (MISA, legal) | Reported rule: store and process on servers in Zambia unless a transfer is permitted. Hostinger and Brevo servers are probably outside Zambia. Get legal advice before launch; the consent wording is a mitigation, not proof of compliance |
| Retention periods | Attention (MISA) | The policy says "only as long as needed". MISA must set real periods and a deletion routine |
| Data-subject requests | Attention | Handled by email only; the app has no self-service export or delete |
| Communication opt-out | Attention | Announcement emails go to the chosen audience regardless of the "I agree to receive communications" box. They should respect it |
| Age rules | Attention | No age check and the policy is silent. Decide whether under-18 students may apply |

## What changed in the code
New: `src/content/{membership,organisation}.json`, `src/hooks/usePageMeta.ts`, `scripts/{sync-seo,seo-check}.mjs`,
`index.html` (metadata, JSON-LD, noscript copy), `public/` (robots, sitemap, llms.txt, security.txt, icons, social image,
six policy pages, `legal.css`), `deploy/nginx.misamembership.online.conf`. Edited: landing page, wizard, login, reset, dashboard,
not-found, `App.tsx` (lazy screens, `/earnings` removed), `vite.config.ts`, `tsconfig.app.json`, email footer, `package.json`.
The old favicon was the website builder's purple "d", not MISA's brand; it is replaced by the MISA letters.
