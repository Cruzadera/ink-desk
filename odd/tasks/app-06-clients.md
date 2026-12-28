# APP-06: manage and search clients (issue #8)

Branch `feature/8-inkdesk-manage-and-search-clients`, one PR for the issue, test runner `npm test` (vitest), all checks `npm run check`.

## Specs

- S1 Fields: stable identifier "System-assigned"; "Name | Yes"; "Phone | Yes | Normalized; validated before opening WhatsApp"; "Notes | No | No automatic health data". "A client can be created and edited with name and phone."
- S2 "Search works by name and by phone."
- S3 "Archiving a client does not delete its history."
- S4 "Matching phone numbers follow the defined behavior." Owner's decision (2026-12-28): warn and allow. The warning names the clients that already hold the number, archived ones included, and offers to open them or save anyway.
- S5 "WhatsApp opens the expected recipient, and an invalid phone is rejected first." "The button opens the chat; it does not read conversations."
- S6 "The export and restore proven in #7 covers the data added here".
- S7 STYLE_GUIDE.md applies: three layouts, both themes, interface copy in Spanish.
- Out of scope: "importing or reading conversations, and client accounts".

Assumptions (not asked by the issue):

- A number without country prefix is Spanish: 9 digits starting with 6, 7, 8 or 9 get `+34`. Other countries need `+` or `00`.
- An invalid number is rejected when saving, so it never reaches WhatsApp.
- An archived client leaves the list and can be recovered from its record.

## Tasks

- T1 — S1-S6 — phone rules, `clients` table, API and export proof — inline — done, 21b387f
- T2 — S1-S5, S7 — search, record and form screens — inline — done, 1448d07
- T3 — S1-S7 — browser check in the three layouts and both themes — inline — done

## Log

- L1 (2026-12-28) Original request: `/issue-dev 8`.
- L2 (2026-12-28) Matching phones: "Avisar y permitir".
- L3 (2026-12-28) RED before the API and phone rules (both new test files failed). `npm run check` passes.
- L4 (2026-12-28) Browser, fictitious data, local emulation: create, edit, search by name and phone, duplicate
  warning, archive and WhatsApp link; phone, tablet width and computer, light and dark, no sideways scroll.
  Fixed a stale "no clients" message while a search was loading. Not tried on real devices or a Cloudflare account.
- L5 (2026-12-28) Gap: an archived client can only be reached again through its record or the duplicate warning.
- Next: owner's validation, then push and PR.
