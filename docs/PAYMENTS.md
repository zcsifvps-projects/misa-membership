# Payments: manual (direct) payments, the Finance role and the payment-method switch

Written 10 December 2026 (steps 20-22). MISA stopped depending on PrimePay, so members now pay MISA directly (bank or
mobile-money transfer). PrimePay is switched off, not deleted, and can be switched back on from Settings.

## Who does what

| | Member | Finance | Admin |
|---|---|---|---|
| See how to pay, report "I've paid" with proof | yes | no | no |
| Record a payment received (bank, mobile money, cash at the office) | no | **yes** | no (refused) |
| Confirm / "can't find it" on a reported payment | no | **yes** | no (refused) |
| Cancel a payment (reason required) | no | no | **yes** |
| Read all payments, export CSV | own only | yes | yes |
| Open a member's proof of payment | own | yes (proofs only, never ID documents) | yes |
| Change the payment method, edit payment details | no | no | **yes** |
| Create finance accounts | no | no | **yes** |
| See Members, Approvals, documents, settings, audit, stats | no | **no** | yes |

The person who approves members (admin) never marks them paid, and the person who confirms money (finance) never approves
members. Every record, confirm, reject, cancel, mode change and finance-account creation is in the audit log.

## The payment method (Settings, "How members pay")

| Mode | Member sees | PrimePay routes | "I've paid" | Finance record / confirm |
|---|---|---|---|---|
| **manual** (default) | How to pay + I've paid | refused (409); callbacks acknowledged but ignored | allowed | allowed |
| **online** | Pay by mobile money | allowed | refused (409) | record allowed; anything already reported stays in the queue |
| **both** | both | allowed | allowed | allowed |

- Online / Both are refused unless the PrimePay API key **and** callback credentials are in `backend/.env`.
- Changing the mode needs a reason (audit log). It never changes existing payments.
- The free-text box in that card is now only **extra notes** shown under the payment methods (e.g. office hours for cash).

## Where members pay (Settings → Payments, "Where members pay")

Bank accounts and mobile-money numbers are **not** typed as free text any more. Each payment method is stored on its own
(`backend/src/paymentAccounts.ts`, `systemconfig` key `payment_accounts`, logos in `payment_logo:<id>`; no schema change):

- The **type** (Bank transfer, Airtel Money, MTN MoMo, Zamtel Kwacha, Other) is kept apart from the recipient's name and number.
- Admins add, edit, reorder, switch on/off and remove methods, and upload a logo (PNG/JPG/WebP, resized in the browser to
  ≤ 256 px and ≤ 40 KB; SVG is refused). Members see only switched-on methods, in that order, with Copy buttons.
- Every change is in the audit log with the old and new name/number (`config.payment_account.*`). Saves take a row lock, so two
  admins saving at once cannot overwrite each other.
- A member's report must name one of the switched-on methods; the server fills in the method and bank/network from it (the
  member cannot type a different account), and the audit row keeps a copy of the account details as they were that day.
- With no methods set up, members are told to contact MISA and the form falls back to a generic method list.

## The member's Subscription page

One page that follows the member's situation, all decided by the server (`GET /api/payments/due`):

- **Membership state**: `new` (approved, first payment), `renewal_due` (inside the renewal window), `expired`, `active`.
- **Payment state**, kept separate: `pending` (waiting for finance), `rejected` (finance's reason shown, member submits corrected
  details; the old one stays in the history), `approved` (verified in the last 30 days, with receipt and certificate link),
  `not_submitted`.
- **Payment reference**: the member number, or `MISA-XXXXXXXX` (from the account id) before there is one. Finance can search
  for either in Record payment.
- The amount is the fee; paying a different amount needs a reason (stored with the payment). Below the fee is still refused.
- While a payment is pending, the form is hidden (no duplicate submissions).

## Money rules (backend/src/paymentRules.ts, unit-tested)

- The fee due comes from the server (tier price, half for associates). A browser can never set it.
- Amount below the fee: refused. Equal: accepted. More: accepted and flagged ("Overpaid by").
- **Registration**: confirming starts the membership on the date the money arrived. If the application is not approved yet, the
  payment is completed and **held**; approving the application starts the membership.
- **Renewal**: new end date = the later of (current end date, payment date) + 1 year, so paying early keeps the unused days.
  Back-dated payments are allowed (a very old payment shows the membership as expired).
- Receipt numbers are `RCT-YYYY-NNNN`, sequential per year. A reference can be used only once; cancelling or rejecting a payment
  frees it. Confirming twice does nothing the second time.

## Flow

1. Admin approves the application. 2. Member pays MISA and uploads proof (amount, date and reference visible).
3. Finance is emailed and sees the badge; opens the proof; **Confirm** or **Can't find it** (with a note the member sees).
4. Confirm: payment completed, receipt number issued, membership started or extended, certificate updated, member emailed.

## Eligibility fix

The restricted-job screen matches whole words now (`backend/src/eligibility.ts`): "Computer Technician", "Campaign Manager" and
"Employment Officer" are no longer blocked by the letters "mp". "MP", "Police Officer", "Deputy Minister" still are.

## Deploying

No schema surprises: `npx prisma db push` only adds nullable or defaulted columns. On a new server: seed admins, set the payment
details in Settings, create a finance account, do one full test (below). Old databases: run `npm run fix-admin-tier` (dry run first).

## Checks

Offline (no server): `npm run test:unit` and `npm run test:security`.

Live, against a LOCAL server only (`npm run dev`, then in another terminal):

    cd backend
    npm run test:security                                   # member-token checks (throwaway member)
    SECURITY_TEST_FINANCE_EMAIL=... SECURITY_TEST_FINANCE_PASSWORD=... \
    SECURITY_TEST_ADMIN_EMAIL=...   SECURITY_TEST_ADMIN_PASSWORD=...   npm run test:security
    # full money flow (records and then cancels real local test payments; needs an APPROVED local member with a tier):
    SECURITY_TEST_PAYMENT_FLOW=1 SECURITY_TEST_MEMBER_EMAIL=member@example.com <the four variables above> npm run test:security

The admin account used must not have two-step sign-in turned on.

Manual checklist (once per deployment):
1. Admin: Settings → Payments → Where members pay: add the bank account, Airtel Money (Austen Kayanda) and MTN MoMo (ZAMBIA MISA) with their numbers and logos.
   Member (approved): Subscription shows New member, the fee, all three methods, the MISA- reference and the form; submit needs a method, a reference and a file.
2. Finance: badge shows 1, "Waiting for you" appears, View proof opens, Confirm issues a receipt; the member gets the email and the membership is active.
3. Member reports again with the same reference: refused. Finance marks one "can't find it": member sees the note and can report again.
4. Finance records an early renewal: end date = old end date + 1 year.
5. Admin: no Record or Confirm buttons; Cancel needs a reason; row stays crossed out; Manual changes lists tier/validity edits.
6. Settings: switch to Both (refused unless PrimePay is configured), then back to Manual; payments unchanged.

## Open points for MISA

- The FAQ "Will I get my money back if my application is rejected?" says yes, but members pay only **after** approval, so
  a rejected application has nothing to refund. The existing sentences were left as they are; MISA should decide the wording.
- The public pages (home, FAQ, refunds, privacy, terms) are static and describe direct payment. If online payment is switched
  on again they should be reviewed. Inside the app, screens follow the chosen mode automatically.
- "Police"/"military" in a job title still blocks an application (e.g. "Police Reporter"). Optional: flag for admin review instead.
- Finance accounts are not forced to use two-step sign-in (it is admin-only today). Consider extending it, because they handle money.
- Cancelling a payment does not change the membership it started; adjust it with the existing tools (they are logged under Manual changes).
