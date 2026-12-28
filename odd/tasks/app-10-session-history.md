# Reschedule and keep session history (issue #12)

Branch `feature/12-inkdesk-reschedule-and-keep-session-hist`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`, full gate `npm run check`.

## Specs

- S1. "Rescheduling applies the same-start warning." "Rescheduling changes date and start time; the price can be edited." Same date rules as creation, no duration.
- S2. "Cancelling keeps the appointment information." Statuses: "Pending, confirmed, completed or cancelled". Assumption: any status can change to any other; recovering a cancelled one at a taken start warns too.
- S3. "A session can be completed and receive its own notes and photos." "Session notes" "Belong to one appointment". "Attachment session | No | Optional link for progress photos".
- S4. "The client's history can be consulted."
- S5. "An edit from a second device is detected and does not silently overwrite the first."
- S6. "The export and restore proven in #7 covers the data added here".

Out: automatic reminders and Google Calendar synchronization.

## Tasks

- [x] T1. Migration 0005, edit API with version check, session photo links, history query, export coverage (S1-S6). Inline. ad83215
- [x] T2. Appointment screen actions and notes, edit screen, session photos, client history, style guide (S1-S5). Inline. d1004de
- [x] T3. Full check, browser run with two tabs, independent verification (S1-S6).

Design: `appointments.notes` and `appointments.version` columns; `appointment_images` table, so a session photo is
also an image of its tattoo. An edit sends the version it read; a stale one answers 409 `changed`.

Risk: item 4 (concurrent edits).

## Log

- L1 (2026-12-28). "/issue-dev 12"
- L2 (2026-12-28). RED: new API, export and screen tests failed before the code. `npm run check` passed.
  Browser at 390px: two tabs saving notes (second refused, its text kept), photo upload, same-start warning on
  rescheduling, completing, client history. RDD off (global), so no native review.
- L3 (2026-12-28). Independent verification found one blocker (S5): on the day view the open appointment jumped
  to another when cancelled or moved, losing typed notes. Fixed with a RED test and reproduced as fixed in the
  browser; `npm run check` passed with 267 tests. Also fixed: text typed during a save, and a late save
  blanking the newly shown period.
- L4 (2026-12-28). Accepted, not changed: unsaved notes are dropped on leaving the screen; two appointments moved
  to one start at the same instant get no warning (as on creation); a progress photo can become the cover of a
  tattoo without final design.
- L5 (2026-12-28). "por cierto cuando subas esta issue, actualiza produccion". Pending until merged: remote
  migration 0005 and deploy.
