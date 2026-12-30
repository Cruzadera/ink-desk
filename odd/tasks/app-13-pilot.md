# Run the pilot and set the primary agenda (issue #15, APP-13)

Branch `feature/15-inkdesk-run-the-pilot-and-set-the-primar`. Delivery: one PR per slice, never closing #15 before the
pilot ends (`ask-on-risk`). Tests: `npm test` (Vitest), full gate `npm run check`.

## Specs

- S1. "Every pre-pilot decision is recorded before real client data is entered." The decisions: "Final name and
  ownership of the project, provider accounts and billing.", "Own domain or subdomain.", "Internal storage and
  billing limits.", "Conditions for handling client data.", "Support procedure."
- S2. "The critical checks pass: authorized access, both devices, concurrency, same-start warnings, time changes,
  uploads, offline behavior, updates and restore."
- S3. "Keep Google Calendar as a temporary backup through an explicit manual procedure; do not maintain two
  independent agendas indefinitely." "Automated backups (#14) must be in place before Google Calendar stops being
  that temporary backup."
- S4. "The agreed sample of real appointments is completed."
- S5. "Incidents are classified and the continuity criterion is applied."
- S6. "If accepted, the date when the new agenda becomes primary is set."
- S7. Evidence: "Artist feedback and recorded decision. Work tested only with fictitious data is not considered
  production."

Out of scope: "capacity review and migrations (APP-14 to APP-16)."

Assumptions (proposals until the owner or the artist confirms them): the pilot sample, the incident classes and the
continuity thresholds written in `docs/pilot.md`.

## Tasks

- [x] T1 (S1, S3, S5, S6) inline: pilot runbook `docs/pilot.md` and README link. Commit 9737dec.
- [x] T2 (S2) inline: run the automated part of the critical checks and record the evidence (L6).
- [ ] T3 (S1) owner: take the pending decisions.
- [ ] T4 (S2) owner: device checks on iPhone and iPad, production export and clean restore.
- [ ] T5 (S3, S4, S7) owner and artist: run the pilot.
- [x] T6 (S5, S6) owner and artist: continuity decision and, if accepted, the primary-agenda date.

## Log

- L1 (2026-12-29) Request: "15 Develop this issue with Organic Driven Development (ODD). The owner authorized local
  implementation of this issue by launching it."
- L2 Sources: issue #15 and sections 1, 4, 7 and 12 of the roadmap v1.2 (not in the repository).
- L3 Only the repository work can be done in this session: T3 to T6 wait on the owner, the artist and real devices.
- L4 Earlier owner decision (2026-12-29): #14 is paused and left out of the pilot; meanwhile a weekly manual
  production export to an encrypted disk, one trial restore before real client data, and Google Calendar as the
  agenda backup.
- L5 Finding: the API and the app cannot delete a client, an appointment or an image.
- L6 (2026-12-29) `npm run check` at the T1 content: exit 0, 23 test files and 332 tests passed, build done. Passive
  documentation, so no RED test applies. Nothing was tried on a real device, against production or with real data.
  Risk: none.
- L7 Next step: T3, one pending decision at a time.
- L8 (2026-12-30) The owner reported the pilot done, the calendar imported, and the artist accepting InkDesk as the
  primary agenda. T3 to T5 have no recorded evidence and stay unchecked.
