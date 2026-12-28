# Browse agenda and prepare a session (issue #11)

Branch `feature/11-inkdesk-browse-agenda-and-prepare-a-sess`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`, full gate `npm run check`.

## Specs

- S1. "iPhone shows the day and allows moving between dates."
- S2. "iPad shows the week with the appointment detail." Assumption: the approved redesign mockup (#33) sets the shape: week strip, day list and detail panel.
- S3. "Local dates and times are correct, including around a daylight-saving change." Studio time, `Europe/Madrid`.
- S4. "Cancelled appointments are distinguishable."
- S5. "Each appointment shows its start time only, and its detail shows the price when set."
- S6. "The project, its references and notes are reachable from the appointment." Also "The agreed final design must be reachable from the appointment."

Out: editing appointments and session history (APP-10).

## Tasks

- [x] T1. Studio date helpers and `GET /api/appointments?from&to` (S1, S3, S4). Inline. bc832b7
- [x] T2. Agenda screen, detail panel, styles and style guide (S1-S6). Inline. bc832b7
- [x] T3. Full check and browser run on phone, iPad both orientations and daylight saving (S1-S6).

## Log

- L1 (2026-12-28). "/issue-dev 11"
- L2 (2026-12-28). RED: 12 new tests failed before the code existed. `npm run check` passed with 237 tests.
  Browser with invented data: phone 390px (light and dark, no sideways scroll), iPad 1180x820 and 820x1180,
  day and week navigation, 2027-03-28 (spring change) shows 10:00. The autumn change is covered by tests only.
  RDD off. Not tried on a real iPhone or iPad. Risk: none. Pending: owner validation, push, PR.
