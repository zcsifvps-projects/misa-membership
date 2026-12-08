#!/usr/bin/env python3
"""Step 12: polish pass (no palette changes).
  Toasts (ask-sonner) . landing-page motion (improve-animations rubric) . admin/member dashboard (emil-design-eng, apple-design)
Run from the project root. Every anchor must match; on any mismatch that file is left untouched and the script stops."""
import os, re, subprocess, sys

def load(p): return open(p, encoding='utf-8').read()
def save(p, s): open(p, 'w', encoding='utf-8').write(s)

def edit(path, pairs):
    """pairs: (label, old, new[, expected_count]) - exact text, each must match exactly expected_count times (default 1)."""
    s = load(path)
    for item in pairs:
        label, old, new = item[0], item[1], item[2]
        want = item[3] if len(item) > 3 else 1
        n = s.count(old)
        if n != want:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected {want}). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    save(path, s)

def write_new(path, text, label):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    save(path, text); print(f"[OK]   {path}: {label}")

# ═══ 1. TOASTS: one Toaster, one look ════════════════════════════════════════════════════════════
# The app mounted TWO toast systems at once (shadcn's Radix toaster + Sonner), so admin screens and
# member screens toasted differently. Everything now goes through Sonner. The seven admin files that call
# toast({ title, description, variant }) keep working unchanged through this adapter.
write_new('src/lib/notify.ts', """import { toast as sonner } from 'sonner';

type LegacyToast = {
  title?: string;
  description?: string;
  variant?: 'default' | 'destructive';
  duration?: number;
};

// Titles that report a fact rather than "it worked" (no green tick for these).
const NEUTRAL = /^(no |nothing )|rejected/i;

// Adapter for the older toast({ title, description, variant }) calls used across the admin screens.
// Confirmations disappear after 4s; errors stay for 7s so they can actually be read.
export const toast = ({ title, description, variant, duration }: LegacyToast) => {
  const text = title || (variant === 'destructive' ? 'Something went wrong' : 'Done');
  if (variant === 'destructive') return sonner.error(text, { description, duration: duration ?? 7000 });
  if (NEUTRAL.test(text)) return sonner(text, { description, duration: duration ?? 4000 });
  return sonner.success(text, { description, duration: duration ?? 4000 });
};

export const useToast = () => ({
  toast,
  dismiss: (id?: string | number) => sonner.dismiss(id),
});
""", "adapter from the old toast API onto Sonner")

write_new('src/components/ui/use-toast.ts', "export { toast, useToast } from '@/lib/notify';\n", "use-toast now re-exports the Sonner adapter")

write_new('src/components/ui/sonner.tsx', """import { Toaster as Sonner } from 'sonner';
import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';

type ToasterProps = React.ComponentProps<typeof Sonner>;

// The single Toaster for the whole app (mounted once in App.tsx). Cards stay neutral so the app's palette is
// untouched; only the small status icon carries colour. Per-call durations: confirmations 4s, errors 7s+.
const Toaster = (props: ToasterProps) => (
  <Sonner
    theme="light"
    position="bottom-right"
    closeButton
    visibleToasts={3}
    duration={4000}
    icons={{
      success: <CheckCircle2 className="h-4 w-4 text-green-600" />,
      error: <XCircle className="h-4 w-4 text-red-600" />,
      info: <Info className="h-4 w-4 text-blue-600" />,
      warning: <AlertTriangle className="h-4 w-4 text-amber-600" />,
      loading: <Loader2 className="h-4 w-4 animate-spin text-gray-500" />,
    }}
    toastOptions={{
      classNames: {
        toast: '!rounded-lg !border-gray-200 !shadow-lg',
        title: '!font-medium !text-gray-900',
        description: '!text-gray-600',
      },
    }}
    {...props}
  />
);

export { Toaster };
""", "single Sonner Toaster: close button, status icons, 3 visible")

edit('src/App.tsx', [
 ("unmount the second (Radix) toaster: import", 'import { Toaster } from "@/components/ui/toaster";\n', ''),
 ("unmount the second (Radix) toaster: element", '        <Toaster />\n        <Sonner />', '        <Sonner />'),
])

# Loading toasts are now UPDATED in place (same id) instead of dismissed and replaced, so there is no flash.
edit('src/components/dashboard/SubscriptionTab.tsx', [
 ("payment toast: failed to initiate",
  "toast.dismiss(loadingToastId); toast.error('Failed to initiate payment.'); setProcessingTier(null); return;",
  "toast.error('Failed to initiate payment.', { id: loadingToastId }); setProcessingTier(null); return;"),
 ("payment toast: check your phone",
  "      toast.dismiss(loadingToastId);\n      toast.success('Check your phone and approve the payment prompt. You may receive it more than once until you approve, cancel, or it times out.');",
  "      toast.success('Check your phone and approve the payment prompt. You may receive it more than once until you approve, cancel, or it times out.', { id: loadingToastId, duration: 10000 });"),
 ("payment toast: error",
  "      toast.dismiss(loadingToastId);\n      toast.error(error instanceof Error ? error.message : 'Payment error');",
  "      toast.error(error instanceof Error ? error.message : 'Payment error', { id: loadingToastId });"),
 ("status toast: confirmed",
  "        toast.dismiss(loadingToastId);\n        toast.success('Payment confirmed! Subscription active.');",
  "        toast.success('Payment confirmed! Subscription active.', { id: loadingToastId });"),
 ("status toast: failed",
  "toast.dismiss(loadingToastId); toast.error(statusResult.message || 'Payment failed.', { duration: 12000 });",
  "toast.error(statusResult.message || 'Payment failed.', { id: loadingToastId, duration: 12000 });"),
 ("status toast: pending",
  "toast.dismiss(loadingToastId); toast.info('Still pending. Approve on your phone.');",
  "toast.info('Still pending. Approve on your phone.', { id: loadingToastId });"),
 ("status toast: could not verify",
  "catch { toast.dismiss(loadingToastId); toast.error('Could not verify payment.'); }",
  "catch { toast.error('Could not verify payment.', { id: loadingToastId }); }"),
 ("no perpetual pulse on the 'Awaiting Payment' badge",
  "border-amber-200 animate-pulse text-xs", "border-amber-200 text-xs"),
])

# remove the old Radix toast files once nothing imports them
for dead in ('src/components/ui/toaster.tsx', 'src/components/ui/toast.tsx', 'src/hooks/use-toast.ts'):
    if not os.path.exists(dead): continue
    key = dead.replace('src/', '').replace('.tsx', '').replace('.ts', '')
    hit = subprocess.run(['grep', '-rln', '--include=*.ts', '--include=*.tsx', f"{key}\"", 'src'], capture_output=True, text=True).stdout.split()
    hit += subprocess.run(['grep', '-rln', '--include=*.ts', '--include=*.tsx', f"{key}'", 'src'], capture_output=True, text=True).stdout.split()
    hit = [h for h in hit if h != dead and not h.endswith(('ui/toaster.tsx', 'ui/toast.tsx', 'hooks/use-toast.ts'))]
    if hit: print(f"[SKIP] {dead} still imported by {hit}")
    else: os.remove(dead); print(f"[OK]   {dead} removed (old Radix toast, unused)")

# ═══ 2. GLOBAL: easing tokens, touch + popover origin, hover only where hover exists ═════════════
edit('tailwind.config.ts', [
 ("hover: variants only apply on devices that can hover (no false hovers on touch)",
  '  darkMode: ["class"],', '  darkMode: ["class"],\n  future: { hoverOnlyWhenSupported: true },'),
 ("strong easing curves as Tailwind utilities (ease-out-strong, ease-in-out-strong, ease-drawer)",
  "    extend: {\n",
  "    extend: {\n      transitionTimingFunction: {\n        'out-strong': 'cubic-bezier(0.23, 1, 0.32, 1)',\n        'in-out-strong': 'cubic-bezier(0.77, 0, 0.175, 1)',\n        drawer: 'cubic-bezier(0.32, 0.72, 0, 1)',\n      },\n"),
])

css = load('src/globals.css')
if '/* ─── Motion + interaction polish' not in css:
    css = css.rstrip('\n') + """

/* ─── Motion + interaction polish ─────────────────────────────────────────────────────────── */
:root {
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --ease-drawer: cubic-bezier(0.32, 0.72, 0, 1);
}

/* No ~300ms tap delay on touch devices, and no double-tap zoom on controls. */
button, a, [role="button"], summary, label, select { touch-action: manipulation; }

/* Popovers, selects, dropdowns and tooltips grow out of the control that opened them (modals stay centred). */
[data-radix-popper-content-wrapper] > [data-state] { transform-origin: var(--radix-popper-transform-origin); }

/* Anchor links glide, except for people who asked for less motion. */
html { scroll-behavior: auto; }
@media (prefers-reduced-motion: no-preference) { html { scroll-behavior: smooth; } }
/* The sticky landing-page nav is 6rem tall; without this the target heading hides underneath it. */
section[id] { scroll-margin-top: 6rem; }

@keyframes reveal-in { from { opacity: 0; transform: translateY(16px); } }
@keyframes reveal-fade { from { opacity: 0; } }
@keyframes faq-in { from { opacity: 0; transform: translateY(-4px); } }
"""
    save('src/globals.css', css); print("[OK]   src/globals.css: easing tokens, touch-action, popover origin, smooth anchors, keyframes")

# ═══ 3. SHARED COMPONENTS ════════════════════════════════════════════════════════════════════════
edit('src/components/ui/button.tsx', [
 ("press feedback on pointer-down (scale 0.97), specific properties, strong ease-out, calm under reduced motion",
  "ring-offset-background transition-colors focus-visible:outline-none",
  "ring-offset-background transition-[color,background-color,border-color,box-shadow,transform] duration-150 ease-out-strong active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:outline-none"),
])

d = load('src/components/ui/dialog.tsx')
before = d
d = re.sub(r"\s*data-\[state=(?:open|closed)\]:slide-(?:in|out)-(?:from|to)-(?:left-1/2|top-\[48%\])", "", d)
if d == before: print("[FAIL] dialog.tsx: diagonal slide classes not found"); sys.exit(1)
if "shadow-lg duration-200 data-[state=open]:animate-in" not in d:
    print("[FAIL] dialog.tsx: duration anchor not found"); sys.exit(1)
d = d.replace("shadow-lg duration-200 data-[state=open]:animate-in",
              "shadow-lg duration-200 data-[state=closed]:duration-150 [animation-timing-function:cubic-bezier(0.23,1,0.32,1)] data-[state=open]:animate-in")
save('src/components/ui/dialog.tsx', d)
print("[OK]   src/components/ui/dialog.tsx: no diagonal drift (modals appear centred), strong ease-out, exit faster than enter")

edit('src/components/dashboard/Sidebar.tsx', [
 ("drawer uses the drawer curve instead of a weak ease-in-out",
  "transition-transform duration-300 ease-in-out", "transition-transform duration-300 ease-drawer"),
])

edit('src/pages/Dashboard.tsx', [
 ("mobile backdrop fades with the drawer instead of popping in and out",
  "      {sidebarOpen && (\n        <div\n          className=\"fixed inset-0 z-20 bg-black/50 lg:hidden print:hidden\"\n          onClick={() => setSidebarOpen(false)}\n        />\n      )}\n",
  "      <div\n        aria-hidden=\"true\"\n        className={`fixed inset-0 z-20 bg-black/40 transition-opacity duration-300 ease-out-strong lg:hidden print:hidden ${sidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}\n        onClick={() => setSidebarOpen(false)}\n      />\n"),
 ("track whether the first stats load finished",
  "  const loadStats = useCallback(async () => {\n    if (!isAdmin) return;\n    try {\n      const memberStats = await memberService.getMemberStats();\n      setStats(memberStats);\n    } catch (error) {\n      console.error('Failed to load stats:', error);\n    }\n  }, [isAdmin]);",
  "  const [statsReady, setStatsReady] = useState(false);\n  const loadStats = useCallback(async () => {\n    if (!isAdmin) { setStatsReady(true); return; }\n    try {\n      const memberStats = await memberService.getMemberStats();\n      setStats(memberStats);\n    } catch (error) {\n      console.error('Failed to load stats:', error);\n    } finally {\n      setStatsReady(true);\n    }\n  }, [isAdmin]);"),
 ("pass statsReady to the overview",
  "            stats={stats} \n            announcements={announcements}\n",
  "            stats={stats} \n            statsReady={statsReady}\n            announcements={announcements}\n"),
])

# ═══ 4. DASHBOARD: flat surfaces, honest hovers, steady numbers ══════════════════════════════════
# Stat cards: skeleton instead of a flash of zeros on first load
ov = 'src/components/dashboard/OverviewTab.tsx'
if 'Skeleton' not in load(ov).split('export const OverviewTab')[0]:
    print("[FAIL] OverviewTab: Skeleton is not imported"); sys.exit(1)
edit(ov, [
 ("prop: statsReady", "  stats: MemberStats;\n", "  stats: MemberStats;\n  statsReady?: boolean;\n"),
 ("destructure statsReady", "  canAccessMemberFeatures,\n  stats,\n", "  canAccessMemberFeatures,\n  stats,\n  statsReady = true,\n"),
 ("skeleton: total members",
  '<div className="text-2xl font-bold text-gray-900">{stats.totalMembers}</div>',
  '<div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{statsReady ? stats.totalMembers : <Skeleton className="h-8 w-16" />}</div>'),
 ("skeleton: active members",
  '<div className="text-2xl font-bold text-gray-900">{stats.activeMembers}</div>',
  '<div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{statsReady ? stats.activeMembers : <Skeleton className="h-8 w-16" />}</div>'),
 ("skeleton: revenue",
  '<div className="text-2xl font-bold text-gray-900">ZMW {stats.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>',
  '<div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{statsReady ? `ZMW ${stats.revenueThisMonth.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : <Skeleton className="h-8 w-32" />}</div>'),
 ("skeleton: pending approvals",
  '<div className="text-2xl font-bold text-gray-900">{stats.pendingApprovals}</div>',
  '<div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{statsReady ? stats.pendingApprovals : <Skeleton className="h-8 w-16" />}</div>'),
 ("announcement tile is not clickable, so it no longer lifts on hover",
  'p-4 rounded-xl border border-blue-50 bg-blue-50/30 hover:bg-white hover:shadow-md transition-all duration-300',
  'p-4 rounded-xl border border-blue-50 bg-blue-50/30'),
])

edit('src/components/dashboard/NotificationsTab.tsx', [
 ("informational card: no hover lift, no transition-all",
  'shadow-sm hover:shadow-md hover:border-blue-100 transition-all duration-300 group relative overflow-hidden', 'shadow-sm relative overflow-hidden'),
 ("icon tile: flat, no zoom on hover",
  'w-12 h-12 bg-gradient-to-br from-blue-50 to-indigo-50 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-inner group-hover:scale-110 transition-transform duration-300',
  'w-12 h-12 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0'),
 ("title: drop the hover colour change (the card is not clickable)",
  'truncate pr-8 group-hover:text-blue-700 transition-colors', 'truncate'),
])
# the "NEW" badge appeared on hover for EVERY announcement regardless of age: it told people something untrue
nt = load('src/components/dashboard/NotificationsTab.tsx')
a = nt.find('<div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">')
b = nt.find('</Badge>\n                </div>', a)
if a == -1 or b == -1: print("[FAIL] NotificationsTab: NEW badge block not found"); sys.exit(1)
a = nt.rfind('\n', 0, a) + 1
b = b + len('</Badge>\n                </div>\n')
nt = nt[:a] + nt[b:]
if '<Badge' not in nt:
    nt = nt.replace("import { Badge } from '@/components/ui/badge';\n", '')
save('src/components/dashboard/NotificationsTab.tsx', nt)
print("[OK]   src/components/dashboard/NotificationsTab.tsx: removed the always-on 'NEW' badge (it showed on every item)")

edit('src/components/dashboard/AnnouncementsTab.tsx', [
 ("announcement card: no lift or ring on hover (it is not clickable)",
  'group relative bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-md transition-all duration-300 ring-offset-2 hover:ring-2 hover:ring-blue-100',
  'group relative bg-white rounded-xl border border-gray-100 p-6 shadow-sm'),
])
edit('src/components/MemberList.tsx', [
 ("member row: colour change on hover, instant press feedback, no shadow jump",
  'className="hover:shadow-md transition-shadow cursor-pointer hover:bg-gray-50"',
  'className="cursor-pointer transition-colors duration-150 hover:bg-gray-50 active:bg-gray-100"'),
])
edit('src/components/RegistrationApproval.tsx', [
 ("application card is not clickable: no hover shadow", '<Card className="hover:shadow-md transition-shadow">', '<Card>'),
])

# Flatten gradients to their own base colour (same hues, calmer surfaces). Longest patterns first.
FLAT = [
 ("bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700", "bg-blue-600 hover:bg-blue-700"),
 ("bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700", "bg-green-600 hover:bg-green-700"),
 ("bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600", "bg-blue-600"),
 ("bg-gradient-to-r from-blue-600 to-indigo-600", "bg-blue-600"),
 ("bg-gradient-to-br from-blue-50 to-indigo-50", "bg-blue-50"),
 ("bg-gradient-to-r from-blue-50 to-indigo-50", "bg-blue-50"),
 ("bg-gradient-to-br from-green-50 to-emerald-50", "bg-green-50"),
 ("bg-gradient-to-r from-green-50 to-emerald-50", "bg-green-50"),
 ("bg-gradient-to-br from-purple-50 to-violet-50", "bg-purple-50"),
 ("bg-gradient-to-br from-amber-50 to-orange-50", "bg-amber-50"),
 ("bg-gradient-to-br from-emerald-50 to-green-50", "bg-emerald-50"),
 ("bg-gradient-to-br from-blue-100 to-indigo-100", "bg-blue-100"),
]
DASH = sorted(os.path.join('src/components/dashboard', f) for f in os.listdir('src/components/dashboard') if f.endswith('.tsx')) + [
  'src/components/MemberList.tsx', 'src/components/RegistrationApproval.tsx', 'src/components/AddMemberDialog.tsx',
  'src/components/AuditLogViewer.tsx', 'src/components/MemberManagement.tsx', 'src/components/MemberProfile.tsx']
flat_total = 0
for p in DASH:
    s = load(p); n0 = s.count('bg-gradient')
    for old, new in FLAT: s = s.replace(old, new)
    save(p, s); flat_total += n0 - s.count('bg-gradient')
    if s.count('bg-gradient'): print(f"[NOTE] {p}: {s.count('bg-gradient')} gradient(s) left untouched (unrecognised pairing)")
print(f"[OK]   dashboard + admin screens: {flat_total} gradients flattened to their base colour")

# Numbers and headings: semibold, tight tracking on large text, tabular figures so values do not jitter or misalign
typo_total = 0
for p in DASH:
    s = load(p); c = s.count('text-2xl font-bold')
    if c:
        s = s.replace('text-2xl font-bold', 'text-2xl font-semibold tabular-nums tracking-tight'); save(p, s); typo_total += c
print(f"[OK]   dashboard + admin screens: {typo_total} large headings/figures set to semibold + tabular figures + tight tracking")

# ═══ 5. LANDING PAGE motion ══════════════════════════════════════════════════════════════════════
IDX = 'src/pages/Index.tsx'
edit(IDX, [
 ("scroll reveal: a short stagger within each batch of elements that scroll into view",
"""      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }""",
"""      (entries) => {
        // Elements that arrive together (a row of cards) enter 60ms apart, capped so nothing waits long.
        entries.filter((e) => e.isIntersecting).forEach((entry, i) => {
          (entry.target as HTMLElement).style.setProperty('--reveal-delay', `${Math.min(i, 5) * 60}ms`);
          entry.target.classList.add('reveal-visible');
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }"""),
 ("nav button: no lift (it sits under the cursor all the time)",
  "text-white transition-all hover:shadow-lg hover:-translate-y-0.5\">Get Started", "text-white\">Get Started"),
 ("CTA button: no lift",
  "text-white transition-all hover:shadow-xl hover:-translate-y-0.5\">Start Your Application", "text-white\">Start Your Application"),
 ("hero outline button: no lift", "transition-all hover:-translate-y-0.5 hover:bg-blue-600", "hover:bg-blue-600"),
 ("benefit cards: specific properties, 200ms, strong ease-out, smaller lift",
  "transition-all duration-300 hover:shadow-xl hover:border-blue-200 hover:-translate-y-1 reveal",
  "transition-[transform,box-shadow,border-color] duration-200 ease-out-strong hover:shadow-lg hover:border-blue-200 hover:-translate-y-0.5 reveal"),
 ("eligibility + fee cards: same",
  "transition-all duration-300 hover:shadow-xl hover:-translate-y-1 reveal",
  "transition-[transform,box-shadow] duration-200 ease-out-strong hover:shadow-lg hover:-translate-y-0.5 reveal", 2),
 ("FAQ rows: only the shadow animates", "transition-all hover:shadow-md reveal", "transition-shadow duration-200 hover:shadow-md reveal"),
 ("section headings: tighter tracking on large text (5 of them)",
  "text-3xl md:text-4xl font-bold text-gray-900", "text-3xl md:text-4xl font-bold tracking-tight text-gray-900", 5),
 ("hero title enters first", "font-bold text-gray-900 mb-6 leading-tight\">",
  "font-bold text-gray-900 mb-6 leading-tight tracking-tight hero-in\" style={{ '--i': 0 } as React.CSSProperties}>"),
 ("hero paragraph enters second",
  "<p className=\"text-base sm:text-xl text-gray-600 max-w-3xl mx-auto mb-8\">",
  "<p className=\"text-base sm:text-xl text-gray-600 max-w-3xl mx-auto mb-8 hero-in\" style={{ '--i': 1 } as React.CSSProperties}>"),
 ("hero button enters last",
  "<div className=\"flex justify-center\">\n            <a href=\"#how-it-works\">",
  "<div className=\"flex justify-center hero-in\" style={{ '--i': 2 } as React.CSSProperties}>\n            <a href=\"#how-it-works\">"),
 ("page-scoped motion CSS: one-shot entrance that does not fight hover transitions; calm reduced-motion version",
"""        .reveal { opacity: 0; transform: translateY(24px); transition: opacity 0.6s ease-out, transform 0.6s ease-out; }
        .reveal-visible { opacity: 1; transform: translateY(0); }
        @media (prefers-reduced-motion: reduce) { .reveal { opacity: 1; transform: none; transition: none; } }""",
"""        /* The old .reveal rule set a 600ms transition on every card, which silently overrode the cards' own
           hover transition (so hovers felt sluggish). The entrance is now a one-shot animation with
           'backwards' fill: it never leaves a transform behind, so hover effects work normally afterwards. */
        .reveal { opacity: 0; }
        .reveal-visible { opacity: 1; animation: reveal-in 500ms var(--ease-out) var(--reveal-delay, 0ms) backwards; }
        .hero-in { animation: reveal-in 600ms var(--ease-out) calc(var(--i, 0) * 70ms) backwards; }
        details[open] > :not(summary) { animation: faq-in 200ms var(--ease-out); }
        @media (prefers-reduced-motion: reduce) {
          .reveal-visible, .hero-in { animation: reveal-fade 300ms ease backwards; }
          details[open] > :not(summary) { animation: none; }
        }"""),
])

print("\nStep-12 polish applied. Hard-refresh (Ctrl+Shift+R) before judging it, then run both type checks.")
