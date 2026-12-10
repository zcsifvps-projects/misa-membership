# Data integrity (ACID)

MySQL 8 with InnoDB tables: every statement is transactional and committed data survives a crash (**durability**);
nightly `deploy/backup.sh` dumps cover loss of the server.

## Atomicity: things that change together are saved together
Each of these runs in ONE database transaction (`prisma.$transaction`); if any step fails, nothing is saved:

| Action | Saved together |
|---|---|
| Submit / resubmit an application | the application + the applicant's profile details + their status ("submitted") |
| Approve | the application + the member account (updated, or created for a paper application) + the link between them |
| Reject, Request info, Under review, Reopen | the application status + the member's status |
| Confirm / record a manual payment | payment, receipt number, subscription, member number, member status (`paymentService.ts`) |
| Online (PrimePay) activation | subscription, payment link, member number, member status |
| Report a payment | the payment + its proof document |
| Admin adds a member | the account + its first complimentary subscription |
| Admin tier override, admin validity change | old subscription cancelled + new one + member status/number |
| Member deletes their account | all personal data removed in one go |
| Announcement | the announcement + its recipient list |

E-mails and audit-log entries are written after the transaction commits.

## Isolation: two clicks, two admins, two callbacks
Every state change first **claims** the row with a conditional update (`updateMany ... where status = <expected>`).
InnoDB locks the row, so only one request can win; the other sees nothing to change and gets a clear 409 (or, where
repeating is harmless, the same result again):
- an application is approved, rejected or put under review once, never twice;
- a reported payment is confirmed once (a second confirm returns "already confirmed");
- a PrimePay payment activates one membership even if the callback and the status check arrive together;
- a renewal reminder is claimed before it is sent, so it goes out once.

## Consistency: rules the database enforces
Unique: e-mail, member number (MZ-YYYY-NNNN), receipt number (RCT-YYYY-NNNN), payment reference (while active).
Numbers are issued as "highest so far + 1" inside the transaction; if two are issued at the same instant, the
unique index rejects one and the whole transaction is retried (up to 3 times). Foreign keys stop deleting a member
who has payment history. Fees, actors and statuses are decided on the server, never taken from the browser.
