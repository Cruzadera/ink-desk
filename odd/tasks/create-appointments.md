# Create appointments from client context (issue #10)

Branch `feature/10-inkdesk-create-appointments-from-client`. Delivery: one PR (`ask-on-risk`). Tests: `npm test` (Vitest), full gate `npm run check`.

## Specs

- S1. "An appointment is linked to a project and therefore to its client." Owner decision (L2): a booking without a chosen tattoo creates a blank project in the same save.
- S2. "An appointment is saved with a date and start time, without duration." DT10: stored in UTC, shown in `Europe/Madrid`. Assumption: a local time skipped by the spring change is rejected; a repeated autumn time means its first occurrence.
- S3. "The price can be left empty, and a saved price is shown unchanged; a negative price is rejected." Per appointment, in euros, informative only. Checked in the API and the interface. Stored in cents.
- S4. Status: "pending, confirmed, completed or cancelled". Default pending.
- S5. "Booking at the same start as an active appointment shows a warning before saving." It can still be saved. Assumption: active means not cancelled.
- S6. "Submitting twice creates one appointment." DT10: idempotency key on create, here the appointment id made by the form.
- S7. "A missing client or project can be created from the flow." Required to book: client name and phone, date and start time.
- S8. "The export and restore proven in #7 covers the data added here".
- S9. Entry points: agenda, client record and tattoo record. A saved appointment opens its own screen. Interface in Spanish, following STYLE_GUIDE.md.

Out: agenda views (APP-09), rescheduling and history (APP-10).

## Tasks

- [x] T1. Shared rules, storage and API (S1-S7). Inline. e2436d8
- [x] T2. Booking form, appointment screen and entry points (S1-S3, S5-S7, S9). Inline. 6284945
- [x] T3. Export and restore coverage (S8). Inline. e2436d8
- [x] T4. Full check, browser run and independent verification (S1-S9).

Risk: item 4 (concurrent repeated creation).

## Log

- L1 (2026-12-28). "/issue-dev 10"
- L2 (2026-12-28). Required project against optional tattoo details: owner chose "Tatuaje vacío automático".
- L3 (2026-12-28). RED: new API and shared tests failed before the code existed. `npm run check` passed.
  Browser at 390px: invalid price, double click, same-start warning, no sideways scroll.
- L4 (2026-12-28). Independent verification found two defects: "Cambiar cliente" kept the other client's
  tattoo, and a resend with corrected data reported the old appointment as saved. Both fixed: the second
  now answers 409 `already_saved` (RED 5 tests, then `npm run check` with 222 passing). Both re-run in the
  browser. The first has no automated test: the project has no DOM test setup.
- L5 (2026-12-28). Accepted: two different bookings sent at the same instant for one start get no warning.
  RDD off (global), so no native review. Owner validated locally ("todo ok") and approved push, PR and merge. Pending: migration
  `0004_appointments.sql` on production (docs/images.md). Lists of appointments come with APP-09.
