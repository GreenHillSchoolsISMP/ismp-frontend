# "We received your report" email

The email people get after sending a public report is sent by the **ISMP
backend** (through Brevo), not by this frontend, so this folder only holds the
new design for the backend to use.

- `report-received.html` - the HTML body (table layout and inline styles, so it
  holds up in Gmail, Outlook and phone mail apps).
- `report-received.txt` - the plain-text body, sent alongside it.

Both use Django-style placeholders. Fill them from the report that was just
created:

| Placeholder | Value |
|---|---|
| `{{ ticket_number }}` | e.g. `INC-20261111-0017` |
| `{{ tracking_code }}` | e.g. `M68R-4GDM` |
| `{{ track_url }}` | `https://<site>/report?ticket=<ticket_number>` (the link the old email used) |
| `{{ department_name }}` | the team the report went to |

Subject stays `We received your report {{ ticket_number }}`.

To preview without the backend, replace the placeholders with sample values and
open the HTML file in a browser.
