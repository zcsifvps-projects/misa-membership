# MISA Zambia — UI/Data Bug Report

Found via screenshots of the live app (misamembership.online) on mobile. Please investigate and fix the following.

## 1. Audit Logs page

- **"info" badge is clipped/overlapping** at the top-right of each log card — text is cut off (renders as "infc" instead of "info"). Badge is likely positioned too close to / outside the card's right edge. Needs proper padding/right-margin or repositioning within the card bounds.
- **A loading/divider element overlaps the "IP Address" and "Target" labels** at the bottom of log cards when scrolling (visible as a horizontal bar rendered on top of text). Check z-index and skeleton loader positioning — it shouldn't render over live content.
- **IP Address and Target fields always show "N/A"** — logging isn't capturing these fields at all. Check the backend log-write logic to confirm these are being populated from the request (req.ip, target resource, etc.).
- **User shows as "Unknown" on logout events** even when the email matches a known user (e.g. "Unknown (lwipasilungwe7@gmail.com)"), while the login event for the same email correctly resolves to the user's name ("Lwipa Silungwe"). Logout logging isn't doing the same user-lookup/join as login logging — make it consistent.
- **Sticky header overlaps scrolled content** — "Audit Logs (186)" / "Activity Summary" tab labels get clipped at the top when the page is scrolled. Likely a z-index or sticky-header height issue.

## 2. Dashboard / Recent Activity

- **Inconsistent STUDENT tier payment amounts** — one activity entry shows ZMW 100.00 (matches official Student tier price) and another shows ZMW 1500.00, both labeled "STUDENT". No validation is enforcing tier price limits on manual/admin payment entry. Add server-side validation against `membershipconfig` pricing, or at least flag mismatches.

## 3. Backups tab

- **All backup entries show identical size (500 MB) and duration (30 min)** regardless of actual backup job — looks like hardcoded/placeholder values instead of real measured stats. Check the backup job script to confirm it's writing actual size/duration on completion.
- **Storage path is truncated with ellipsis** (`s3://backups/misa-...`) with no way to view the full path (no tooltip, expand, or copy button). Add a way to see/copy the full path, e.g. in the "Details" view.

## 4. Configurations tab

- **"Next Run" dates are in the past** relative to current date — e.g. showing 4/22/2026 and 4/16/2026 when today is 7/3/2026. This suggests the scheduler isn't recalculating next-run times correctly, or the cron job is stalled. Needs investigation into the scheduling logic.

## 5. Restore tab

- **Duplicate/mismatched timestamps on the same restore point card** — card title shows "7/3/2026, 9:03:37 AM" while a line directly below it shows "7/3/2026, 11:03:37 AM" for what should be one single backup event. Check which timestamp is the actual creation time vs. a mislabeled/duplicated field, and fix the display to show one consistent, correct timestamp.
- Same hardcoded 500 MB / "full" values issue as the Backups tab.

## 6. General layout

- **Tab bar ("Backups / Configurations / Restore / Disaster Recovery") overflows the screen width** with "Disaster Recovery" cut off and only a thin gray bar as a scroll hint — not an obvious affordance. Consider adding scroll arrows, a visible scrollbar, or making tabs wrap/scroll more clearly on mobile.
- **Two-column User/Category and IP Address/Target layout feels cramped** on narrower screens, compounding the badge overlap issue above. Review card padding and responsive breakpoints.
