# MISA Zambia Platform — UX/UI Recommendations
**Based on full scan of current codebase (latest zip)**
**Each item references the exact file and line so Claude Code knows where to work**

---

## CONFIRMED ISSUES FROM THE SCAN

| Issue | Where in code | Status |
|-------|--------------|--------|
| All plans shown to every member | `SubscriptionTab.tsx` line 358 — `tiers.filter(t => t.isActive)` with no tier filter | ❌ Must fix |
| Membership ID is UUID slice | `Dashboard.tsx` line 237 — `user.id.substring(0, 8).toUpperCase()` | ❌ Must fix |
| Award rosette always shows | `MembershipCertificate.tsx` line 73 — `display: 'block'` on fallback fires immediately | ❌ Must fix |
| Signatories hardcoded | `MembershipCertificate.tsx` lines 60–68 — literal strings | ❌ Must fix |
| Mobile overlay close ✓ | `Dashboard.tsx` line 254 — `onClick={() => setSidebarOpen(false)}` already exists | ✅ Already done |
| Sidebar at md (768px) | `Sidebar.tsx` line 25 — `md:relative md:translate-x-0` | ⚠️ Change to lg |
| Main content padding | `Dashboard.tsx` line 285 — `p-4 md:p-8` | ⚠️ Improve |
| Certificate mobile scaling | `.certificate-wrapper` scale + hardcoded negative margins | ⚠️ Fix |
| OverviewTab no state logic | No `isDraft/isPending/isApproved/isActive/isExpired` checks — same layout for all states | ❌ Must fix |
| No admin signatory config | No `SystemConfig` in schema, no settings panel | ❌ Must build |
| No real member number | No `memberNumber` field in schema or generation in server | ❌ Must build |
| Payment bank wrong | Shows FNB in code, site says Investrust Bank Odys Branch | ❌ Must fix |

---

## FIX 1 — SUBSCRIPTION TAB: STOP SHOWING ALL PLANS TO EVERY MEMBER

**File:** `src/components/dashboard/SubscriptionTab.tsx`

**The problem in one line:** `const memberTiers = tiers.filter(t => t.isActive)` — zero filter by the member's actual tier. Then `{true && (` on line 533 means the plans section always renders regardless of approval status.

**Replace the entire member view section with three clearly separate states:**

### State 1 — Not yet approved (draft / submitted / under_review)
Do not show any plan cards at all. Replace the Available Plans card with:
```tsx
<Card className="border-amber-200 bg-amber-50">
  <CardContent className="py-8 text-center space-y-3">
    <div className="text-4xl">⏳</div>
    <h3 className="font-semibold text-amber-900">Awaiting KYC Approval</h3>
    <p className="text-sm text-amber-800 max-w-sm mx-auto">
      Your application is under review. Once approved by the MISA team, 
      you'll be able to activate your membership here.
    </p>
    <p className="text-xs text-amber-700">We'll email you at <strong>{user.email}</strong> when a decision is made.</p>
  </CardContent>
</Card>
```

### State 2 — Approved, no active subscription yet
Show exactly ONE plan card — the tier assigned to this member:
```tsx
const assignedTier = tiers.find(t => t.tier === user.membershipTier);
```
Render only that one card. No grid. No other tiers. Center it on the page, max-width 480px.

Below the card add a small note:
```tsx
<p className="text-xs text-gray-500 text-center mt-2">
  Your membership tier has been assigned based on your application. 
  If you think this is incorrect, contact{' '}
  <a href="mailto:info@misazambia.org.uk" className="text-blue-600 underline">info@misazambia.org.uk</a>
</p>
```

### State 3 — Active subscription
Show only the current plan card (no payment form — they've already paid). Display:
- Plan name and tier badge
- Valid until date prominently
- Features list
- A "Renew" button only when expiry is within 30 days or subscription has expired

The Available Plans grid with all tiers remains only in the **admin view** of the subscription tab (the admin "Membership Tiers" tab — already separated in the sidebar). Members never see a comparison grid.

---

## FIX 2 — REAL MEMBERSHIP ID: MZ-YYYY-NNNN FORMAT

**Files:** `server/prisma/schema.prisma`, `server/src/server.ts`, `src/types/index.ts`, `Dashboard.tsx` line 237

### Step 1 — Add to schema
```prisma
model User {
  // ... existing fields ...
  memberNumber  String?  @unique  // e.g. MZ-2025-0001
}
```
Run `npx prisma migrate dev --name add_member_number`

### Step 2 — Generate on first subscription activation
In `server/src/server.ts`, inside the function that activates a subscription (where `upsertMembershipCertificate` is called), add member number generation if the user doesn't already have one:
```typescript
// After subscription is created and before returning response:
const existingUser = await prisma.user.findUnique({ where: { id: userId } });
if (!existingUser?.memberNumber) {
  const year = new Date().getFullYear();
  const count = await prisma.user.count({
    where: { memberNumber: { startsWith: `MZ-${year}-` } }
  });
  const memberNumber = `MZ-${year}-${String(count + 1).padStart(4, '0')}`;
  await prisma.user.update({ where: { id: userId }, data: { memberNumber } });
}
```

### Step 3 — Expose via API
Make sure `/api/auth/me` includes `memberNumber` in its response so the frontend gets it.

### Step 4 — Add to types
```typescript
// src/types/index.ts — inside User interface
memberNumber?: string;
```

### Step 5 — Use it on certificate
`Dashboard.tsx` line 237, change:
```tsx
memberId={user.id.substring(0, 8).toUpperCase()}
```
to:
```tsx
memberId={user.memberNumber || 'Pending Assignment'}
```

### Step 6 — Show member number on profile and overview
On the Overview tab, inside the member's profile card, show:
```
Member ID: MZ-2025-0042
```
Tell them to use it as the payment reference when paying offline. This replaces the vague instruction "Use your Member ID or Full Name as payment reference" — now they actually know their Member ID.

---

## FIX 3 — CERTIFICATE: REMOVE ROSETTE, ADD BLUE SEAL

**File:** `src/components/MembershipCertificate.tsx`

### Part A — Remove the award rosette entirely

**In the JSX**, delete this entire block (lines ~73–80):
```tsx
<div className="award-ribbon">
    <img src="" alt="Award Rosette" onError={...} />
    <div className="award-ribbon-fallback" style={{ display: 'block' }}></div>
</div>
```
Why it always shows: the `src=""` immediately fires `onError`, which hides the img and sets the fallback div to `display: 'block'`. The red ribbon has been there since day one, not because anyone wanted it.

**In the CSS** (the `<style>` block), delete all rules for:
- `.award-ribbon`
- `.award-ribbon img`
- `.award-ribbon-fallback`
- `.award-ribbon-fallback::before`
- `.award-ribbon-fallback::after`

### Part B — Add a blue MISA official seal

**In the JSX**, inside `.content-area` after the `.lower-section` closing div, add:
```tsx
<div className="official-seal">
  <div className="seal-ring-outer">
    <div className="seal-ring-inner">
      <div className="seal-core">
        <span className="seal-line-1">MISA</span>
        <span className="seal-line-2">ZAMBIA</span>
        <span className="seal-divider">✦</span>
        <span className="seal-line-3">OFFICIAL</span>
        <span className="seal-line-4">MEMBER</span>
      </div>
    </div>
  </div>
</div>
```

**In the CSS**, add these rules:
```css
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
    background: radial-gradient(circle at 38% 32%, #4a7fd4 0%, #1e3a8a 50%, #0f2060 100%);
    box-shadow:
        0 0 0 1.2mm #ffffff,
        0 0 0 2.2mm #1e3a8a,
        0 0 0 3mm #b8d0f8,
        0 2mm 5mm rgba(0,0,0,0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    background-image:
        repeating-conic-gradient(from 0deg, rgba(255,255,255,0.06) 0deg 8deg, transparent 8deg 16deg),
        radial-gradient(circle at 38% 32%, #4a7fd4 0%, #1e3a8a 50%, #0f2060 100%);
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
    color: #ffffff;
    text-align: center;
    gap: 0.3mm;
}

.seal-line-1 {
    font-size: 6.5pt;
    font-weight: 700;
    letter-spacing: 0.8mm;
    text-transform: uppercase;
}

.seal-line-2 {
    font-size: 5pt;
    font-weight: 600;
    letter-spacing: 0.5mm;
    color: #c8deff;
}

.seal-divider {
    font-size: 7pt;
    color: #a0c4ff;
    line-height: 1;
}

.seal-line-3 {
    font-size: 5.5pt;
    font-weight: 700;
    letter-spacing: 0.4mm;
    color: #d8eaff;
}

.seal-line-4 {
    font-size: 5pt;
    font-weight: 600;
    letter-spacing: 0.3mm;
    color: #b0d0ff;
}
```

---

## FIX 4 — CERTIFICATE SIGNATORIES: ADMIN-CONFIGURABLE

**Files:** `server/prisma/schema.prisma`, `server/src/server.ts`, `src/components/MembershipCertificate.tsx`, `src/pages/Dashboard.tsx`, `src/components/dashboard/Sidebar.tsx`

### Step 1 — Add SystemConfig to schema
```prisma
model SystemConfig {
  id        String   @id @default(uuid())
  key       String   @unique
  value     String
  updatedAt DateTime @updatedAt
  updatedBy String?
}
```

### Step 2 — Seed default values
In `server/src/seed.ts` or directly in server startup, ensure these records exist:
```typescript
const defaults = [
  { key: 'cert_signatory_1_name',  value: 'Austin Kayanda' },
  { key: 'cert_signatory_1_title', value: 'National Director' },
  { key: 'cert_signatory_1_script', value: 'Kayanda' },  // for the cursive font fallback
  { key: 'cert_signatory_2_name',  value: 'Dyson Goma' },
  { key: 'cert_signatory_2_title', value: 'Chairperson-Membership Committee' },
  { key: 'cert_signatory_2_script', value: 'Dyson Goma' },
];
for (const d of defaults) {
  await prisma.systemConfig.upsert({ where: { key: d.key }, update: {}, create: d });
}
```

### Step 3 — Add server routes
```
GET  /api/config/certificate   → public (needed when loading certificate)
PUT  /api/config/certificate   → admin only, body: { key, value }
```

### Step 4 — Add to MembershipCertificate props
```typescript
interface MembershipCertificateProps {
  memberName: string;
  membershipCategory: string;
  membershipTier: string;
  memberId: string;
  validFrom: string;
  validTo: string;
  signatory1Name: string;
  signatory1Title: string;
  signatory1Script: string;
  signatory2Name: string;
  signatory2Title: string;
  signatory2Script: string;
}
```

Replace the hardcoded values in the JSX:
```tsx
// Line 58 - change:
<div className="signature-fallback">Kayanda</div>
// To:
<div className="signature-fallback">{signatory1Script}</div>

// Line 60 - change:
<p className="signatory-name">Austin Kayanda</p>
// To:
<p className="signatory-name">{signatory1Name}</p>

// Line 61 - change:
<p className="signatory-title">National Director</p>
// To:
<p className="signatory-title">{signatory1Title}</p>

// Same pattern for signatory 2
```

### Step 5 — Fetch config in Dashboard.tsx before rendering certificate
```typescript
// Add to Dashboard.tsx state:
const [certConfig, setCertConfig] = useState({ 
  signatory1Name: 'Austin Kayanda',
  signatory1Title: 'National Director',
  signatory1Script: 'Kayanda',
  signatory2Name: 'Dyson Goma',
  signatory2Title: 'Chairperson-Membership Committee',
  signatory2Script: 'Dyson Goma',
});

// Add to useEffect on mount:
const config = await fetch('/api/config/certificate').then(r => r.json());
setCertConfig(config);

// Pass to component:
<MembershipCertificate
  ...existingProps
  signatory1Name={certConfig.signatory1Name}
  signatory1Title={certConfig.signatory1Title}
  signatory1Script={certConfig.signatory1Script}
  signatory2Name={certConfig.signatory2Name}
  signatory2Title={certConfig.signatory2Title}
  signatory2Script={certConfig.signatory2Script}
/>
```

### Step 6 — Admin settings panel
Add a new "Settings" button to the admin sidebar in `Sidebar.tsx` (use `Settings` icon from lucide-react).

Build `src/components/dashboard/SettingsTab.tsx` with a Certificate Signatories section:
```
Certificate Signatories

Signatory 1
  Full Name:     [Austin Kayanda          ]
  Title:         [National Director       ]
  Cursive Name:  [Kayanda                 ]  ← what appears in the handwritten style

Signatory 2
  Full Name:     [Dyson Goma                              ]
  Title:         [Chairperson-Membership Committee        ]
  Cursive Name:  [Dyson Goma                              ]

[ Save Changes ]
```
On save, call `PUT /api/config/certificate` for each changed key. Log the change to the audit log (action: `config.certificate.updated`).

---

## FIX 5 — SIDEBAR: CHANGE BREAKPOINT FROM md TO lg

**File:** `src/components/dashboard/Sidebar.tsx` line 25

**Current:**
```
md:relative md:inset-y-auto md:left-auto md:z-auto md:translate-x-0 md:flex md:shrink-0
```

**Change every `md:` prefix to `lg:` prefix:**
```
lg:relative lg:inset-y-auto lg:left-auto lg:z-auto lg:translate-x-0 lg:flex lg:shrink-0
```

**Also update the mobile topbar in `Dashboard.tsx`:**
Line 273 — change `md:hidden` to `lg:hidden` (the hamburger menu bar)
Line 253 — change `md:hidden` to `lg:hidden` (the overlay backdrop)

**Why:** At 768px (md), the sidebar takes 256px leaving only ~512px for content. On a tablet in portrait this is too cramped. At 1024px (lg) the sidebar works comfortably alongside content. Below 1024px, the sidebar slides in on tap — same as mobile.

---

## FIX 6 — PADDING: CONSISTENT SPACING SYSTEM

**File:** `src/pages/Dashboard.tsx` line 285

**Current:**
```tsx
<div className="p-4 md:p-8">
```

**Change to:**
```tsx
<div className="px-4 py-4 sm:px-5 sm:py-5 lg:px-8 lg:py-8">
```

This gives:
- Mobile (< 640px): 16px all sides — comfortable but not wasteful
- Small tablet (640–1024px): 20px — slight breathing room
- Desktop (1024px+): 32px — full padding

**Also fix inside cards** — several cards in `SubscriptionTab.tsx` and `OverviewTab.tsx` use `p-4` directly inside `CardContent`. For smaller screens this is fine. The issue is when card content wraps or overflows horizontally. Add `overflow-x-auto` wrapper around any table or horizontal list:

In `SubscriptionTab.tsx` around the payment history list:
```tsx
<div className="overflow-x-auto">
  {/* existing payment history map */}
</div>
```

---

## FIX 7 — CERTIFICATE MOBILE SCALING: FIX THE GAP BELOW

**File:** `src/components/MembershipCertificate.tsx` CSS section

**Current approach uses `transform: scale()` with hardcoded negative margins:**
```css
@media (max-width: 1100px) {
    .certificate-wrapper { transform: scale(0.8); margin-bottom: -40mm; }
}
@media (max-width: 800px) {
    .certificate-wrapper { transform: scale(0.55); margin-bottom: -90mm; }
}
@media (max-width: 500px) {
    .certificate-wrapper { transform: scale(0.35); margin-bottom: -130mm; }
}
```
The negative margins are guesses that work on some screen sizes and leave a white gap on others.

**Replace the entire scaling approach with viewport-relative sizing:**

Change `.certificate-outer` CSS:
```css
.certificate-outer {
    width: min(280mm, 94vw);
    height: auto;
    min-height: calc(min(280mm, 94vw) * (196 / 280));
    /* keep all existing background/border/padding/etc */
}
```

Remove all the `@media (max-width: ...)` transform blocks entirely.

Add to `.certificate-wrapper`:
```css
.certificate-wrapper {
    width: 100%;
    display: flex;
    justify-content: center;
    padding: 16px 0;
}
```

This way the certificate scales smoothly at every size using `min()` — 280mm on large screens, 94vw on small screens — and because it's normal document flow (not a CSS transform), there's no layout gap left behind.

Also update `.content-area` padding to scale with the certificate size:
```css
.content-area {
    padding: clamp(12mm, 4vw, 24mm) clamp(10mm, 4vw, 28mm) clamp(12mm, 4vw, 40mm);
}
```
This prevents text from spilling outside the content area on very small screens.

---

## FIX 8 — OVERVIEW TAB: STATE-DRIVEN MEMBER CONTENT

**File:** `src/components/dashboard/OverviewTab.tsx`

**Current member view** (lines ~119–140): Shows "My Membership" card with status/tier badges and a "Quick Actions" card with Manage Subscription and Update Profile buttons — the same layout regardless of whether the user just registered 5 minutes ago or has been an active member for 3 years. The "Subscription expired" message fires even when the user has never had a subscription.

**Add state detection at the top of the non-admin branch:**
```typescript
const isDraft = !user.registrationStatus || user.registrationStatus === 'draft';
const isPendingReview = user.registrationStatus === 'submitted' || user.registrationStatus === 'under_review';
const isApproved = user.registrationStatus === 'approved';
const isActive = user.membershipStatus === 'active';
const isExpired = user.membershipStatus === 'expired';
const hasEverSubscribed = !!user.approvalDate; // rough proxy if no subscription history available
```

**Render a context banner at the very top of the member view based on state:**

```tsx
{/* State banner - shows different message per stage */}
{isDraft && (
  <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
    <CardContent className="flex items-center justify-between py-4 flex-wrap gap-3">
      <div>
        <p className="font-semibold text-blue-900">Welcome to MISA Zambia!</p>
        <p className="text-sm text-blue-700">Complete your membership application to get started.</p>
      </div>
      <Button onClick={() => setActiveTab('kyc')} className="bg-blue-600 hover:bg-blue-700 text-white shrink-0">
        Submit Application →
      </Button>
    </CardContent>
  </Card>
)}

{isPendingReview && (
  <Card className="border-amber-200 bg-amber-50">
    <CardContent className="py-4">
      <p className="font-semibold text-amber-900">✅ Application Submitted</p>
      <p className="text-sm text-amber-800 mt-1">
        Your application is under review. We'll email you at <strong>{user.email}</strong> when a decision is made.
        Typically reviewed within 5 working days.
      </p>
    </CardContent>
  </Card>
)}

{isApproved && !isActive && (
  <Card className="border-green-200 bg-gradient-to-r from-green-50 to-emerald-50">
    <CardContent className="flex items-center justify-between py-4 flex-wrap gap-3">
      <div>
        <p className="font-semibold text-green-900">🎉 Application Approved!</p>
        <p className="text-sm text-green-700">Activate your membership to receive your certificate and member benefits.</p>
      </div>
      <Button onClick={() => setActiveTab('subscription')} className="bg-green-600 hover:bg-green-700 text-white shrink-0">
        Activate Membership →
      </Button>
    </CardContent>
  </Card>
)}

{isActive && (
  <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50">
    <CardContent className="flex items-center justify-between py-4 flex-wrap gap-3">
      <div>
        <p className="font-semibold text-blue-900">🏆 Active Member — {user.memberNumber}</p>
        <p className="text-sm text-blue-700">Your membership is active. Valid until {currentSubscription?.endDate ? new Date(currentSubscription.endDate).toLocaleDateString() : 'N/A'}.</p>
      </div>
      <Button onClick={() => setActiveTab('certificate')} variant="outline" className="border-blue-300 text-blue-700 shrink-0">
        View Certificate →
      </Button>
    </CardContent>
  </Card>
)}

{isExpired && (
  <Card className="border-red-200 bg-red-50">
    <CardContent className="flex items-center justify-between py-4 flex-wrap gap-3">
      <div>
        <p className="font-semibold text-red-900">⚠ Membership Expired</p>
        <p className="text-sm text-red-700">Renew your membership to restore access to your certificate and benefits.</p>
      </div>
      <Button onClick={() => setActiveTab('subscription')} className="bg-red-600 hover:bg-red-700 text-white shrink-0">
        Renew Now →
      </Button>
    </CardContent>
  </Card>
)}
```

**Remove the generic "Subscription expired. Renew to re-enable..." text** from the Quick Actions card (currently shown to ALL non-active members including brand new ones who have never subscribed). Replace Quick Actions entirely with:
- If `isDraft` or `isPendingReview`: don't show Quick Actions at all — they have one job and the banner above handles it
- If `isApproved && !isActive`: show only "Activate Membership" and "Update Profile"
- If `isActive`: show "View Certificate", "Update Profile"
- If `isExpired`: show "Renew Membership", "Update Profile"

---

## FIX 9 — PAYMENT CHANNELS: CORRECT BANK DETAILS

**File:** `src/components/dashboard/SubscriptionTab.tsx` — the Official Payment Channels card

**Current code shows FNB Bank with account 62805828350.**
**Official MISA Zambia site and the screenshot you sent both show:**
- Investrust Bank, Odys Branch — AC: 110710090610019
- MTN Mobile Money: 0764922238 (Zambia MISA) ✓ already correct
- Airtel Money: 0976185466 (Austin Kayanda) ✓ already correct

Update the bank name from "FNB Bank" to "Investrust Bank, Odys Branch" and account from `62805828350` to `110710090610019`.

Once FIX 4's `SystemConfig` table is built, also move these values into config keys:
```
payment_bank_name    = "Investrust Bank, Odys Branch"
payment_bank_account = "110710090610019"
payment_mtn_number   = "0764922238"
payment_airtel_number = "0976185466"
```
So an admin can update payment channels without a code deploy. Wire the payment channels card to read from `/api/config/payment` (add a new endpoint alongside `/api/config/certificate`).

---

## FIX 10 — CONSISTENT BADGE COLOURS ACROSS ALL COMPONENTS

**File:** `src/pages/Dashboard.tsx` — `getStatusBadge` and `getTierBadge` functions

These functions are already in the code — just make the colours consistent and meaningful. Use these exact classes:

**getTierBadge:**
```typescript
const variants = {
  bronze:      'bg-amber-100 text-amber-800 border border-amber-300',
  silver:      'bg-slate-100 text-slate-700 border border-slate-300',
  gold:        'bg-yellow-100 text-yellow-800 border border-yellow-300',
  student:     'bg-blue-100 text-blue-800 border border-blue-300',
  institution: 'bg-purple-100 text-purple-800 border border-purple-300',
  associate:   'bg-teal-100 text-teal-800 border border-teal-300',
};
```

**getStatusBadge:**
```typescript
const variants = {
  pending:      'bg-amber-100 text-amber-800 border border-amber-300',
  active:       'bg-green-100 text-green-800 border border-green-300',
  inactive:     'bg-gray-100 text-gray-500 border border-gray-300',
  suspended:    'bg-red-100 text-red-800 border border-red-300',
  expired:      'bg-gray-100 text-gray-500 border border-gray-300',
};
```

Move both functions to `src/lib/badges.tsx` and import them in every component that needs them (OverviewTab, MemberList, RegistrationApproval) — so the colours are identical everywhere and don't drift when one file gets edited.

---

## IMPLEMENTATION ORDER FOR CLAUDE CODE

Paste these in this sequence — each builds on the previous:

1. **FIX 9** — correct the bank name/account (30 seconds, zero risk)
2. **FIX 10** — move badge functions to `src/lib/badges.tsx`, update colours
3. **FIX 3 Part A** — delete award rosette JSX and all its CSS
4. **FIX 3 Part B** — add blue seal JSX and CSS
5. **FIX 5** — change sidebar breakpoint from `md` to `lg` in Sidebar.tsx and Dashboard.tsx
6. **FIX 6** — update main content padding in Dashboard.tsx
7. **FIX 7** — fix certificate mobile scaling with `min()` approach
8. **FIX 8** — add state detection and context banners to OverviewTab.tsx
9. **FIX 1** — fix SubscriptionTab to show only assigned tier after approval
10. **FIX 4 Steps 1–3** — add SystemConfig to schema, seed values, add server routes
11. **FIX 2 Steps 1–4** — add memberNumber to schema and server generation logic
12. **FIX 2 Steps 5–6** — wire memberNumber to certificate and show on profile/overview
13. **FIX 4 Steps 4–6** — update MembershipCertificate props, fetch config in Dashboard.tsx
14. **FIX 4 Step 6** — build admin Settings tab with signatory editor

