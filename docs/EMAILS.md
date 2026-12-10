# E-mails the platform sends

All e-mails are built in `backend/src/emailTemplates.ts` and sent through Brevo SMTP (`backend/src/mailer.ts`).
Without the `SMTP_*` settings nothing is sent; each skipped e-mail is written to the server log instead.
E-mails are sent only **after** the database change they describe has been saved, so a failed or undone change
never produces an e-mail. Everything a person typed (names, reasons, notes) is escaped.

| E-mail (subject) | Sent to | When |
|---|---|---|
| Welcome to MISA Zambia | Applicant | First time they submit an application (not on a resubmission) |
| Your MISA Zambia application is under review | Applicant | An admin opens a newly submitted application, or reopens a rejected one |
| More information needed for your MISA Zambia application | Applicant | An admin presses Request Info (the admin's note is included) |
| Your MISA Zambia application has been approved | Applicant | An admin approves. Says how to pay; if a registration payment was already confirmed it says the membership is **active** and gives the Member ID |
| Your MISA Zambia membership account (set password, 24 h link) | New account holder | An admin adds a member, or approves a paper application that had no account |
| Update on your MISA Zambia application | Applicant | An admin rejects (the reason is included) |
| Finish your MISA Zambia membership application | Members with an unsubmitted draft | An admin presses Send reminders on Approvals (at most once per person every 7 days) |
| We received your payment report | Member | The member reports a payment with proof |
| Payment reported: ZMW … from … | Finance staff | A member reports a payment (at most one per finance person every 2 minutes). Each finance person can switch this off in My account → E-mail notifications |
| New membership application: … (or Application resubmitted: …) | Admins | An applicant submits or resubmits an application. Each admin can switch this off in My account → E-mail notifications |
| Payment confirmed (RCT-…) | Member | Finance confirms or records a payment (registration, renewal, or held until approval). Ends with the receipt footer from Organisation settings, if one is set |
| We could not find your payment | Member | Finance marks a reported payment as not found (their note is included) |
| Payment received — your membership is active | Member | Online (PrimePay) payment activates a membership, only when online payments are switched on |
| Your MISA Zambia membership expires in N days | Member | Daily job: **7 days** before the end date (default; Organisation settings → Renewals can change it and add an earlier first reminder), if not renewed and not suspended |
| Your MISA Zambia membership has expired | Member | Daily job (can be switched off in Organisation settings): on the day the membership ends without a renewal (only for memberships that ended in the last 7 days) |
| Announcement title | Members who ticked the communications box | An admin publishes an announcement (others see it only on the dashboard) |
| Reset your MISA Zambia password (1 h link) | Account holder | Forgot password, or Change Password on the profile page |
| Your MISA Zambia account has been deleted | Former member | The member deletes their own account |

The daily reminder job starts one minute after the API starts and then runs every 24 hours. Each reminder is recorded
on the subscription (`renewalReminderStage`: 2 = 7-day reminder, 3 = expired notice) **before** it is sent, so it is
never sent twice; if sending fails the record is undone and the next run tries again. A renewal resets it.
To change the schedule, edit `RENEWAL_STAGES` in `backend/src/server.ts`.
