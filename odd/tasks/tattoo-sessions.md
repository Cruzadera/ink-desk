# One-session and multi-session tattoos (issue #56)

Branch `feature/56-inkdesk-choose-between-single-session-an`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`
(Vitest), full gate `npm run check`.

## Specs

- S1. "A tattoo is marked as one session or several. It is chosen when booking a new tattoo and can be changed
  later." "A new booking can be either kind."
- S2. "Changing a tattoo from one session to several allows booking another session, keeping the existing one."
- S3. "A one-session tattoo that already has an appointment is not offered for another booking."
- S4. "A tattoo with more than one active appointment cannot be changed to one session."
- S5. "The appointments of a tattoo with several sessions show their number, such as session 2." "Session numbers
  follow the dates, and cancelled appointments are not counted."
- S6. "In the import preview, entries that would share a tattoo are shown together, and the artist can keep them
  as sessions of one tattoo or as separate tattoos."
- S7. "The import saves what was chosen in the preview."
- S8. "Existing tattoos get the kind that matches their appointments."

Assumptions (not said by the issue):

- A1. An appointment counts when it is not cancelled.
- A2. A new tattoo is one session unless chosen otherwise.
- A3. The server enforces S3 too: booking it again, or bringing back a cancelled appointment, is refused.
- A4. In the preview, sessions of one tattoo is the default, which is what the import does today. Separate tattoos
  makes one one-session tattoo per entry.
- A5. An entry also shares a tattoo when a stored one of that client and description has an appointment. Keeping
  them as sessions makes that tattoo one of several.

Design: `projects.multi_session` (migration 0006, set from the stored appointments). API `multiSession`, optional on
`POST` and `PUT /projects` (omitted on `PUT` keeps it) and on a new-tattoo booking. A tattoo tells whether it is
`bookable`; an appointment its `multiSession` and `sessionNumber`. New refusals: `one_session` (422, so an app
left open from before takes it as a failure) and `several_sessions` (409).

## Tasks

- [x] T1. Kind of tattoo: migration, API rules, booking and tattoo screens, docs (S1-S4, S8). Inline. c589e75
- [x] T2. Session numbers on the appointments (S5). Inline. 192f776
- [x] T3. Import preview and save, docs (S6, S7). Inline. 8cfcfb4
- [x] T4. Full check, browser run and independent verification (S1-S8). 75118fe, a26f8c2

Risk: item 1 (migration that changes stored rows), item 4 (rules that concurrent requests must not break).

## Log

- L1 (2026-12-29). "/issue-dev 56 Develop this issue with Organic Driven Development (ODD). The owner authorized
  local implementation of this issue by launching it." The issue (Cruzadera/ink-desk#56) is the source of S1-S8.
- L2 (2026-12-29). Baseline on `d8e1a67`: 442 tests pass. RDD off (global), so no native review. Forecast: about
  700 authored lines.
- L3 (2026-12-29). RED observed before each task; `npm run check` passed at each commit (460, 463 and 475 tests).
  Browser run with fictitious data, phone and computer: both kinds, the refusals, numbering and renumbering after a
  cancellation, and an import kept apart.
- L4 (2026-12-29). "cuando termines de hacer el merge, sube a prod". Read as authorizing push, PR, merge and then a
  production deploy. The deploy includes migration 0006.
- L5 (2026-12-29). "si", to using this machine's wrangler session to apply migration 0006 and deploy
  inkdesk-production, for this run.
- L6 (2026-12-29). Independent verification: S1-S6 and S8 met, S7 unmet. Two blockers, fixed with a RED test each:
  the import forgot "separate tattoos" when retried, and an app open from before lost a booking silently on the 409.
- L7 (2026-12-29). Recheck of both blockers: met, no new one. The old app's import stops at a refused entry.
- L8 (2026-12-29). main moved (PR #57, issue #55: tattoo filter and client linking). Merged, resolving the import
  files: a linked entry shares the tattoo of its client. `npm run check` passed with 509 tests; browser run of both
  together. In code, the shared tattoo of a state is `sharedTattoo` and the choice `saveAs`, as `tattoo` is now
  whether an entry says it is one.
