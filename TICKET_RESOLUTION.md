# Ticket resolution

**Story:** As an authorised technician or service officer, I want to record how I resolved a ticket so that the requester understands what was done to address the issue.

Applies to anyone who works tickets, chiefly the Level 2 users (Campus Action Officers). The action is gated by the existing `ticket:update-status` permission.

## What changed

| Task | Where |
| --- | --- |
| Simple text field for the resolution explanation | `src/pages/CampusActionOfficer/StatusControls.tsx` shows a required "How was this resolved?" textarea once **Resolved** is chosen. |
| Let the authorised officer submit it | Same form, **Submit resolution** button. It is disabled while saving, so a double click sends once. |
| Connect to the backend endpoint | `resolveTicket()` in `src/api/ismp.ts`, called from `updateStatus` in `src/pages/CampusActionOfficer/CampusActionOfficer.tsx`. The local ticket only changes after the call succeeds. |
| Show backend validation errors | Field errors on `resolution` are shown beside the form. Other failures show the server's message, or "Could not reach the server". The text is kept so the officer can fix it and resubmit. |
| Show the explanation on ticket details | "How this was resolved" on the officer ticket page and on the supervisor ticket details page (`RecentTicketDetailsPage.tsx`). |
| Show Resolved – Awaiting Confirmation | `statusLabel()` in `src/pages/CampusActionOfficer/officerStatus.ts`, used in the officer queue and on both ticket pages. |

The internal status value is still `Resolved`. Only the label shown to people changed.

The form still checks for at least 10 characters before calling the backend, so obviously empty text never leaves the browser.

## Needs confirming before release

1. **The endpoint is a placeholder.** `resolveTicket` sends `POST /tickets/<ticket number>/resolve/` with `{ "resolution": "<text>" }`. The real path, body field and response shape were not available in this repository. If they differ, change only `resolveTicket` and `ResolveTicketResultDto` (`src/api/types.ts`).
2. **Error format.** Validation errors are read in Django REST Framework style, for example `{ "resolution": ["This field may not be blank."] }`.
3. **The officer queue still runs on mock tickets** (INC-YYYYMMDD-NNNN) with progress kept in local storage. A real backend will probably return 404 for those until the queue is fed by real tickets.
4. **The requester's My Requests page does not show the new label yet.** It reads a different status model (`completed`, `in-progress`). Mapping the backend's resolved status into it is the next step once the endpoint is confirmed.
5. **Confirmation is not built.** The label says "Awaiting Confirmation", but nothing yet lets the requester confirm or reopen the ticket.

## Tests

Run `npm test`. The full suite passes (62 files, 676 tests). The resolution work is covered by:

- `src/api/ismp.test.ts`: the request path and body, path encoding, and errors reaching the caller.
- `src/pages/CampusActionOfficer/officerStatus.test.ts`: the status label and style class.
- `src/pages/CampusActionOfficer/StatusControls.test.tsx`: the form on its own. It covers required text, trimming, backend error then retry, the double-submit guard, other statuses needing no explanation, and no form without permission or on someone else's ticket.
- `src/pages/CampusActionOfficer/CampusActionOfficer.test.tsx`: the full officer flow, including field errors, an unreachable server, retrying after a rejection, the requester update log, and no backend call for other statuses.
- `src/pages/SupervisorDashboard/RecentTicketDetailsPage.test.tsx`: the supervisor page shows the explanation and the new label only for resolved tickets.
