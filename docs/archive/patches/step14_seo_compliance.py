#!/usr/bin/env python3
"""Step 14: SEO / answer-engine / compliance wiring in the existing app files.
Unzip seo-kit.zip into the project root FIRST (it adds the new files), then run this from the project root.
Every anchor must match; on any mismatch that file is left untouched and the script stops."""
import json, re, sys

def load(p): return open(p, encoding='utf-8').read()
def save(p, s): open(p, 'w', encoding='utf-8').write(s)

def edit(path, pairs):
    s = load(path)
    for item in pairs:
        label, old, new = item[0], item[1], item[2]
        want = item[3] if len(item) > 3 else 1
        n = s.count(old)
        if n != want:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected {want}). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new); print(f"[OK]   {path}: {label}")
    save(path, s)

def rx(path, label, pattern, repl, flags=0):
    s = load(path); s2, n = re.subn(pattern, repl, s, count=1, flags=flags)
    if n != 1: print(f"[FAIL] {path}: '{label}' pattern matched {n}x. Nothing written."); sys.exit(1)
    save(path, s2); print(f"[OK]   {path}: {label}")

for need in ('src/content/membership.json', 'src/content/organisation.json', 'src/hooks/usePageMeta.ts'):
    try: load(need)
    except FileNotFoundError: print(f"[FAIL] {need} is missing: unzip seo-kit.zip into the project root first."); sys.exit(1)

# ── 1. Landing page: one content source, landmarks, About, footer links, page metadata ────────────
IDX = 'src/pages/Index.tsx'
edit(IDX, [
 ("imports", "import { Link } from 'react-router-dom';\n",
  "import { Link } from 'react-router-dom';\nimport { usePageMeta } from '@/hooks/usePageMeta';\nimport membership from '@/content/membership.json';\nimport organisation from '@/content/organisation.json';\n"),
 ("page title/description/canonical for this screen", "const Index = () => {\n  useEffect(() => {",
  "const Index = () => {\n  usePageMeta({ title: organisation.homeTitle, description: organisation.homeDescription, path: '/' });\n\n  useEffect(() => {"),
 ("skip link + labelled main navigation",
  '      <nav className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">',
  '      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded focus:bg-white focus:px-4 focus:py-2 focus:text-blue-700 focus:shadow">Skip to main content</a>\n      <nav aria-label="Main" className="border-b bg-white/80 backdrop-blur-sm sticky top-0 z-50">'),
 ("<main> landmark opens", '      <section className="py-12 sm:py-20 px-4">', '      <main id="main">\n      <section className="py-12 sm:py-20 px-4">'),
 ("<main> landmark closes", '      <footer className="bg-gray-900 text-gray-400 py-12 px-4">', '      </main>\n\n      <footer className="bg-gray-900 text-gray-400 py-12 px-4">'),
 ("FAQ answers can carry a link (privacy, contact)",
  '<div className="px-5 pb-5 text-gray-600 leading-relaxed">{f.a}</div>',
  '<div className="px-5 pb-5 text-gray-600 leading-relaxed">{f.a}{f.link && (<>{\' \'}<a href={f.link.href} className="font-medium text-blue-600 underline-offset-2 hover:underline">{f.link.label}</a></>)}</div>'),
 ("About MISA Zambia section (who runs this, with the official site linked)",
  '      <section id="faq" className="py-14 md:py-16 bg-white">',
  '''      <section id="about" className="py-14 md:py-16">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-8 reveal">
            <span className="text-sm font-semibold uppercase tracking-widest text-blue-600">About</span>
            <h2 className="mt-3 text-3xl md:text-4xl font-bold tracking-tight text-gray-900">About MISA Zambia</h2>
          </div>
          <div className="space-y-4 text-gray-600 leading-relaxed reveal">
            <p>MISA Zambia is the Zambian chapter of the Media Institute of Southern Africa (MISA), a regional organisation founded in 1992 that works for freedom of expression, access to information and a free, independent and pluralistic media.</p>
            <p>The Zambia chapter defends and promotes media freedom, freedom of expression and access to information in Zambia. This platform is where journalists, students, media houses and partner organisations apply for membership, pay fees and receive their digital membership certificate.</p>
            <p>
              <a href={organisation.officialSite} rel="noopener" className="font-medium text-blue-600 hover:underline">Visit the MISA Zambia website</a>{' \\u00b7 '}
              <a href="/contact/" className="font-medium text-blue-600 hover:underline">Contact the Secretariat</a>
            </p>
          </div>
        </div>
      </section>

      <section id="faq" className="py-14 md:py-16 bg-white">'''),
 ("footer: policy links and the organisation's contact details",
  '<p className="text-sm">&copy; 2026 MISA Zambia. All rights reserved.',
  '''<nav aria-label="Footer" className="mb-6 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
            <a href="/privacy/" className="text-gray-300 underline-offset-4 hover:text-white hover:underline">Privacy Policy</a>
            <a href="/terms/" className="text-gray-300 underline-offset-4 hover:text-white hover:underline">Terms of Use</a>
            <a href="/cookies/" className="text-gray-300 underline-offset-4 hover:text-white hover:underline">Cookies and local storage</a>
            <a href="/refunds/" className="text-gray-300 underline-offset-4 hover:text-white hover:underline">Payments and refunds</a>
            <a href="/accessibility/" className="text-gray-300 underline-offset-4 hover:text-white hover:underline">Accessibility</a>
            <a href="/contact/" className="text-gray-300 underline-offset-4 hover:text-white hover:underline">Contact</a>
          </nav>
          <address className="mb-6 text-sm not-italic">
            {organisation.legalName}, {organisation.address.street}, {organisation.address.locality} &middot; P.O. Box {organisation.address.postOfficeBox}<br />
            Tel {organisation.phoneDisplay} &middot; <a href={`mailto:${organisation.email}`} className="text-gray-300 underline-offset-4 hover:text-white hover:underline">{organisation.email}</a>
          </address>
          <p className="text-sm">&copy; 2026 MISA Zambia. All rights reserved.'''),
])
# the three data lists now come from src/content/membership.json (the same file index.html's structured data uses)
rx(IDX, "member categories from the shared content file", r"  const memberTypes = \[.*?\n  \];\n",
   "  const memberTypes: { title: string; body: string; note: string }[] = membership.memberTypes;\n", re.S)
rx(IDX, "fees from the shared content file", r"  const fees = \[.*?\n  \];\n",
   "  const fees: { tier: string; price: string; detail: string }[] = membership.fees;\n", re.S)
rx(IDX, "FAQs from the shared content file", r"  const faqs = \[.*?\n  \];\n",
   "  const faqs: { q: string; a: string; link?: { href: string; label: string } }[] = membership.faqs;\n", re.S)
s = load(IDX)   # nav logo gets its size up front (no layout shift); the footer logo loads lazily
logo = '<img src="/misa-logo.png" alt="MISA Zambia Logo" className="w-20 h-20 object-contain" />'
if s.count(logo) != 2: print("[FAIL] Index.tsx: expected 2 logo images"); sys.exit(1)
s = s.replace(logo, '<img src="/misa-logo.png" alt="MISA Zambia Logo" width={80} height={80} decoding="async" className="w-20 h-20 object-contain" />', 1)
s = s.replace(logo, '<img src="/misa-logo.png" alt="MISA Zambia Logo" width={80} height={80} loading="lazy" className="w-20 h-20 object-contain" />', 1)
save(IDX, s); print("[OK]   src/pages/Index.tsx: logo sizes set, footer logo lazy-loaded")

# ── 2. Per-screen metadata: private screens are noindex, the application form is indexable ─────────
for path, comp, imp_anchor, meta in [
 ('src/pages/Login.tsx', 'Login', "import { memberService } from '@/services/memberService';\n",
  "usePageMeta({ title: 'Sign in | MISA Zambia Membership Platform', path: '/login', noindex: true });"),
 ('src/pages/ResetPassword.tsx', 'ResetPassword', "import { memberService } from '@/services/memberService';\n",
  "usePageMeta({ title: 'Set or reset your password | MISA Zambia', path: '/reset-password', noindex: true });"),
 ('src/pages/Dashboard.tsx', 'Dashboard', "import { useAuth } from '@/contexts/AuthContext';\n",
  "usePageMeta({ title: 'Dashboard | MISA Zambia Membership Platform', path: '/dashboard', noindex: true });"),
 ('src/pages/NotFound.tsx', 'NotFound', 'import { useEffect } from "react";\n',
  "usePageMeta({ title: 'Page not found | MISA Zambia', noindex: true });"),
 ('src/pages/RegistrationWizard.tsx', 'RegistrationWizard', "import { useAuth } from '@/contexts/AuthContext';\n",
  "usePageMeta({\n    title: 'Apply for MISA Zambia membership | Register online',\n    description: 'Create your account, enter your details and upload your documents to apply for MISA Zambia membership. Individuals, students and organisations can apply online.',\n    path: '/register',\n  });"),
]:
    q = '"' if path.endswith('NotFound.tsx') else "'"
    imp = f"import {{ usePageMeta }} from {q}@/hooks/usePageMeta{q};\n"
    edit(path, [(f"page metadata import", imp_anchor, imp_anchor + imp), (f"{comp}: set title / robots", f"const {comp} = () => {{\n", f"const {comp} = () => {{\n  {meta}\n")])

# ── 3. Compliance wiring ─────────────────────────────────────────────────────────────────────────────
W = 'src/pages/RegistrationWizard.tsx'
edit(W, [
 ("consent names the Privacy Policy and the processing outside Zambia",
  '<span className="font-semibold">I consent to MISA Zambia processing my personal data</span> for membership administration in line with applicable data protection laws.<Req />',
  '<span className="font-semibold">I consent to MISA Zambia processing my personal data</span> for membership administration, as described in the <a href="/privacy/" target="_blank" rel="noopener" className="text-blue-600 underline">Privacy Policy</a>. I understand that our hosting and email providers may process it on servers outside Zambia.<Req />'),
])
rx(W, "sign-up step: Terms and Privacy links", r'([ \t]*)<p className="text-center text-sm text-gray-600">\s*Already have an account\?',
   lambda m: f'{m.group(1)}<p className="text-center text-xs text-gray-500">By continuing you agree to the <a href="/terms/" target="_blank" rel="noopener" className="underline">Terms of Use</a> and confirm you have read the <a href="/privacy/" target="_blank" rel="noopener" className="underline">Privacy Policy</a>.</p>\n{m.group(0)}')
edit('server/src/emailTemplates.ts', [
 ("email footer says why you got it and links the Privacy Policy",
  "This is an automated message — please do not reply directly.</p>",
  "This is an automated message — please do not reply directly. You are receiving it because you have an account on the MISA Zambia Membership Platform. <a href=\"${process.env.APP_BASE_URL || 'https://misamembership.online'}/privacy/\" style=\"color:#9ca3af;\">Privacy Policy</a></p>"),
])

# ── 4. Routing and build: lazy screens (home page no longer downloads the dashboard), no stray public page ─
APP = 'src/App.tsx'
edit(APP, [
 ("lazy-load every screen except the home page",
  'import Login from "./pages/Login";\nimport ResetPassword from "./pages/ResetPassword";\nimport RegistrationWizard from "./pages/RegistrationWizard";\nimport Dashboard from "./pages/Dashboard";\nimport Earnings from "./pages/Earnings";\nimport NotFound from "./pages/NotFound";\n',
  'const Login = lazy(() => import("./pages/Login"));\nconst ResetPassword = lazy(() => import("./pages/ResetPassword"));\nconst RegistrationWizard = lazy(() => import("./pages/RegistrationWizard"));\nconst Dashboard = lazy(() => import("./pages/Dashboard"));\nconst NotFound = lazy(() => import("./pages/NotFound"));\n'),
 ("react imports", 'import { Toaster as Sonner } from "@/components/ui/sonner";\n', 'import { lazy, Suspense } from "react";\nimport { Toaster as Sonner } from "@/components/ui/sonner";\n'),
 ("loading placeholder", 'import { ProtectedRoute } from "./components/ProtectedRoute";\n',
  'import { ProtectedRoute } from "./components/ProtectedRoute";\n\nconst PageLoading = () => (\n  <div className="flex min-h-screen items-center justify-center" role="status" aria-label="Loading">\n    <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />\n  </div>\n);\n'),
 ("remove the public placeholder /earnings page", '            <Route path="/earnings" element={<Earnings />} />\n', ''),
 ("Suspense opens", '          <Routes>\n', '          <Suspense fallback={<PageLoading />}>\n          <Routes>\n'),
 ("Suspense closes", '          </Routes>\n', '          </Routes>\n          </Suspense>\n'),
])
edit('vite.config.ts', [
 ("vendor chunks", "  plugins: [dyadComponentTagger(), react()],\n",
  "  plugins: [dyadComponentTagger(), react()],\n  build: {\n    rollupOptions: {\n      output: {\n        // Shared libraries get their own files so the home page does not download the dashboard's code.\n        manualChunks: {\n          react: ['react', 'react-dom', 'react-router-dom'],\n          charts: ['recharts'],\n        },\n      },\n    },\n  },\n"),
])
edit('tsconfig.app.json', [("allow importing the shared .json content files", '    "moduleResolution": "bundler",\n', '    "moduleResolution": "bundler",\n    "resolveJsonModule": true,\n')])
d = json.loads(load('package.json')); d['scripts']['check:seo'] = 'node scripts/seo-check.mjs'; d['scripts']['sync:seo'] = 'node scripts/sync-seo.mjs'
save('package.json', json.dumps(d, indent=2) + '\n'); print("[OK]   package.json: npm run check:seo / sync:seo added")
print("\nStep 14 applied. Next:  npm run check:seo && npx tsc --noEmit -p tsconfig.app.json && (cd server && npx tsc --noEmit)")
