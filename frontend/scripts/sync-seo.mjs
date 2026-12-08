// Keeps the crawler-visible parts of index.html (structured data + the <noscript> copy of the page) in step with
// the content the React page uses (src/content/*.json).
//   node scripts/sync-seo.mjs          rewrite index.html
//   node scripts/sync-seo.mjs --check  exit 1 if index.html is out of date (used by npm run check:seo)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const org = JSON.parse(read('src/content/organisation.json'));
const content = JSON.parse(read('src/content/membership.json'));
const site = org.siteUrl;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const graph = [
  {
    '@type': ['Organization', 'NGO'],
    '@id': `${site}/#organization`,
    name: org.legalName,
    alternateName: org.name,
    url: org.officialSite,
    logo: { '@type': 'ImageObject', url: `${site}/misa-logo.png` },
    email: org.email,
    telephone: org.phoneSchema,
    address: {
      '@type': 'PostalAddress',
      streetAddress: org.address.street,
      addressLocality: org.address.locality,
      postOfficeBoxNumber: org.address.postOfficeBox,
      addressCountry: org.address.country,
    },
    sameAs: org.sameAs,
    parentOrganization: { '@type': 'Organization', name: org.parent.name, url: org.parent.url },
    description: 'The Zambian chapter of the Media Institute of Southern Africa. It defends and promotes media freedom, freedom of expression and access to information in Zambia.',
  },
  {
    '@type': 'WebSite',
    '@id': `${site}/#website`,
    url: `${site}/`,
    name: org.siteName,
    inLanguage: 'en',
    publisher: { '@id': `${site}/#organization` },
  },
  {
    '@type': 'WebPage',
    '@id': `${site}/#webpage`,
    url: `${site}/`,
    name: org.homeTitle,
    description: org.homeDescription,
    inLanguage: 'en',
    isPartOf: { '@id': `${site}/#website` },
    about: { '@id': `${site}/#organization` },
  },
  {
    '@type': 'FAQPage',
    '@id': `${site}/#faq`,
    mainEntity: content.faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  },
];

const jsonLd = `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)
  .replace(/</g, '\\u003c')}\n    </script>`;

const noscript = `<noscript>
      <main>
        <h1>${esc(org.siteName)}</h1>
        <p>Apply for MISA Zambia membership online: create an account, enter your details, upload your documents, pay by mobile money once approved, and receive your digital membership certificate. JavaScript is needed to use the application form; this page lists the key facts.</p>
        <h2>Membership categories</h2>
        <ul>
${content.memberTypes.map((t) => `          <li><strong>${esc(t.title)}.</strong> ${esc(t.body)} ${esc(t.note)}</li>`).join('\n')}
        </ul>
        <h2>Annual membership fees</h2>
        <ul>
${content.fees.map((f) => `          <li><strong>${esc(f.tier)}: ${esc(f.price)}.</strong> ${esc(f.detail)}</li>`).join('\n')}
        </ul>
        <h2>Frequently asked questions</h2>
${content.faqs.map((f) => `        <h3>${esc(f.q)}</h3>\n        <p>${esc(f.a)}${f.link ? ` <a href="${esc(f.link.href)}">${esc(f.link.label)}</a>` : ''}</p>`).join('\n')}
        <h2>Contact</h2>
        <p>${esc(org.legalName)}, ${esc(org.address.street)}, ${esc(org.address.locality)}, P.O. Box ${esc(org.address.postOfficeBox)}. Telephone ${esc(org.phoneDisplay)}. Email <a href="mailto:${esc(org.email)}">${esc(org.email)}</a>. <a href="${esc(org.officialSite)}">MISA Zambia website</a>.</p>
        <p><a href="/privacy/">Privacy Policy</a> · <a href="/terms/">Terms of Use</a> · <a href="/cookies/">Cookies and local storage</a> · <a href="/refunds/">Payments and refunds</a> · <a href="/accessibility/">Accessibility</a> · <a href="/contact/">Contact</a></p>
      </main>
    </noscript>`;

const file = path.join(root, 'index.html');
const html = fs.readFileSync(file, 'utf8');
const swap = (src, name, body) => {
  const re = new RegExp(`(<!-- SEO:${name}:START -->)[\\s\\S]*?(<!-- SEO:${name}:END -->)`);
  if (!re.test(src)) throw new Error(`index.html is missing the SEO:${name} markers`);
  return src.replace(re, `$1\n    ${body}\n    $2`);
};
let next = swap(html, 'JSONLD', jsonLd);
next = swap(next, 'NOSCRIPT', noscript);

if (process.argv.includes('--check')) {
  if (next !== html) { console.error('index.html is out of date. Run: node scripts/sync-seo.mjs'); process.exit(1); }
  console.log('index.html structured data and noscript copy are up to date.');
} else {
  fs.writeFileSync(file, next);
  console.log('index.html updated.');
}
