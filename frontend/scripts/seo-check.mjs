// SEO + compliance checks that need nothing running.   Run:  npm run check:seo
// Fails (exit 1) on: stale structured data, missing/duplicate titles and descriptions, wrong canonicals, pages
// without exactly one H1, broken internal links, images without alt text, sitemap entries that point nowhere,
// private pages that are not marked noindex, contact details or prices that drifted from the single source.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));
const org = JSON.parse(rd('src/content/organisation.json'));
const content = JSON.parse(rd('src/content/membership.json'));
const SITE = org.siteUrl;
const SPA_ROUTES = new Set(['/', '/register', '/login', '/reset-password', '/verify-email', '/dashboard']);
const problems = [];
const fail = (where, msg) => problems.push(`${where}: ${msg}`);

// 1. structured data in index.html matches the content files
const sync = spawnSync('node', [path.join(root, 'scripts/sync-seo.mjs'), '--check'], { encoding: 'utf8' });
if (sync.status !== 0) fail('index.html', 'out of date with src/content (run: node scripts/sync-seo.mjs)');

// 2. robots.txt
const robots = rd('public/robots.txt');
if (!new RegExp(`^Sitemap:\\s*${SITE}/sitemap\\.xml\\s*$`, 'm').test(robots)) fail('robots.txt', 'missing Sitemap line');
const starGroup = robots.split(/\n\s*\n/).find((g) => /User-agent:\s*\*/.test(g)) || '';
if (/^Disallow:\s*\/\s*$/m.test(starGroup)) fail('robots.txt', 'blocks the whole site for everyone');
for (const p of ['/login', '/reset-password', '/verify-email', '/dashboard']) {
  if (new RegExp(`^Disallow:\\s*${p}`, 'm').test(starGroup)) fail('robots.txt', `blocks ${p}; noindex could never be read (use noindex, not Disallow)`);
}
for (const bot of ['GPTBot', 'ClaudeBot', 'OAI-SearchBot', 'Claude-SearchBot', 'PerplexityBot']) {
  if (!robots.includes(bot)) fail('robots.txt', `no deliberate rule for ${bot}`);
}

// 3. sitemap
const sitemap = rd('public/sitemap.xml');
const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
if (locs.length === 0) fail('sitemap.xml', 'no URLs');
const pathFor = (u) => new URL(u).pathname;
const fileFor = (p) => (p === '/' ? 'index.html' : p.endsWith('/') ? `public${p}index.html` : null);
for (const u of locs) {
  if (!u.startsWith(SITE + '/')) fail('sitemap.xml', `${u} is not on ${SITE}`);
  const p = pathFor(u);
  if (SPA_ROUTES.has(p) && p !== '/') { if (['/login', '/reset-password', '/verify-email', '/dashboard'].includes(p)) fail('sitemap.xml', `lists private page ${p}`); continue; }
  const f = fileFor(p);
  if (!f || !exists(f)) fail('sitemap.xml', `${u} has no page behind it`);
}

// 4. every static page
const pages = [{ file: 'index.html', url: `${SITE}/` }];
for (const u of locs) { const p = pathFor(u); const f = fileFor(p); if (f && f !== 'index.html' && exists(f)) pages.push({ file: f, url: u }); }
const titles = new Map(), descs = new Map();
const linkOk = (href) => {
  const clean = href.split('#')[0].split('?')[0];
  if (!clean) return true;
  if (clean.startsWith('//') || /^[a-z]+:/i.test(clean)) return true; // external, mailto, tel
  if (SPA_ROUTES.has(clean.replace(/\/$/, '') || '/')) return true;
  if (clean.endsWith('/')) return exists(`public${clean}index.html`);
  return exists(`public${clean}`);
};
for (const { file, url } of pages) {
  const h = rd(file);
  const title = h.match(/<title>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? '';
  const desc = h.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
  if (title.length < 10 || title.length > 70) fail(file, `title is ${title.length} characters (want 10-70)`);
  if (desc.length < 50 || desc.length > 165) fail(file, `description is ${desc.length} characters (want 50-165)`);
  if (titles.has(title)) fail(file, `title duplicates ${titles.get(title)}`); else titles.set(title, file);
  if (descs.has(desc)) fail(file, `description duplicates ${descs.get(desc)}`); else descs.set(desc, file);
  if (h.match(/<link rel="canonical" href="([^"]*)"/)?.[1] !== url) fail(file, `canonical should be ${url}`);
  const h1 = (h.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) fail(file, `has ${h1} <h1> elements (want exactly 1)`);
  for (const k of ['og:title', 'og:description', 'og:url', 'og:image']) if (!h.includes(`property="${k}"`)) fail(file, `missing ${k}`);
  if (/<meta name="robots" content="[^"]*noindex/.test(h)) fail(file, 'public page is marked noindex');
  for (const m of h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try { JSON.parse(m[1]); } catch { fail(file, 'a JSON-LD block is not valid JSON'); }
  }
  for (const m of h.matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) fail(file, `image without alt: ${m[0].slice(0, 60)}`);
  for (const m of h.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) if (!linkOk(m[1])) fail(file, `broken internal link ${m[1]}`);
  if (file !== 'index.html' && !/Last updated:/.test(h)) fail(file, 'no "Last updated" date');
  if (file !== 'index.html' && !h.includes(org.email)) fail(file, 'does not show the contact email');
}

// 5. contact details and prices come from one place
const contact = rd('public/contact/index.html');
for (const v of [org.phoneDisplay, org.address.street, org.address.postOfficeBox]) if (!contact.includes(v)) fail('public/contact', `missing ${v}`);
const indexTsx = exists('src/pages/Index.tsx') ? rd('src/pages/Index.tsx') : '';
for (const k of ['organisation.email', 'organisation.phoneDisplay', 'organisation.address.street']) if (!indexTsx.includes(k)) fail('src/pages/Index.tsx', `footer does not use ${k}`);
if (!indexTsx.includes('membership.json')) fail('src/pages/Index.tsx', 'does not read src/content/membership.json');
if (!/usePageMeta\(\{[\s\S]*?organisation\.homeTitle[\s\S]*?organisation\.homeDescription/.test(indexTsx)) fail('src/pages/Index.tsx', 'page title/description do not come from organisation.json (the source index.html uses)');
const costAnswer = content.faqs.find((f) => /how much/i.test(f.q))?.a ?? '';
for (const f of content.fees.filter((x) => x.price.startsWith('K'))) {
  if (!costAnswer.includes(`${f.tier} ${f.price}`)) fail('membership.json', `cost FAQ does not state "${f.tier} ${f.price}"`);
}
if (new Set(content.faqs.map((f) => f.q)).size !== content.faqs.length) fail('membership.json', 'duplicate FAQ questions');

// 6. private screens must say noindex; stray public route must be gone
const app = rd('src/App.tsx');
for (const [file, route] of [['src/pages/Login.tsx', '/login'], ['src/pages/ResetPassword.tsx', '/reset-password'], ['src/pages/VerifyEmail.tsx', '/verify-email'], ['src/pages/Dashboard.tsx', '/dashboard'], ['src/pages/NotFound.tsx', 'not found']]) {
  if (!/usePageMeta\(\{[\s\S]*?noindex: true/.test(rd(file))) fail(file, `${route} is not marked noindex`);
}
if (!/usePageMeta\(\{[\s\S]*?path: '\/register'/.test(rd('src/pages/RegistrationWizard.tsx'))) fail('src/pages/RegistrationWizard.tsx', 'no page metadata');
if (/path="\/earnings"/.test(app)) fail('src/App.tsx', 'the placeholder /earnings page is still publicly routed');

// 7. security.txt, social image, server config
const sec = rd('public/.well-known/security.txt');
const exp = sec.match(/^Expires:\s*(.+)$/m)?.[1];
if (!exp || !(new Date(exp) > new Date()) || new Date(exp) > new Date(Date.now() + 366 * 864e5)) fail('security.txt', 'Expires must be in the future and within a year');
if (!/^Contact:/m.test(sec)) fail('security.txt', 'no Contact');
const png = fs.readFileSync(path.join(root, 'public/og-image.png'));
if (png.readUInt32BE(16) !== 1200 || png.readUInt32BE(20) !== 630) fail('og-image.png', 'must be 1200x630');
if (png.length > 300 * 1024) fail('og-image.png', 'larger than 300 KB');
if (exists('../deploy/nginx.misamembership.online.conf')) {
  const ng = rd('../deploy/nginx.misamembership.online.conf');
  for (const [needle, why] of [['gzip on', 'compression'], ['X-Robots-Tag', 'noindex header for private screens'], ['return 301 /$1/', 'one address per policy page'], ['error_page 404', 'real 404 status for unknown paths'], ['return 301 https://misamembership.online', 'www to non-www']]) {
    if (!ng.includes(needle)) fail('deploy/nginx.misamembership.online.conf', `missing ${why}`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} SEO/compliance problem(s):\n` + problems.map((p) => `  - ${p}`).join('\n'));
  process.exit(1);
}
console.log(`SEO and compliance checks passed (${pages.length} pages, ${locs.length} sitemap URLs, ${content.faqs.length} FAQs).`);
