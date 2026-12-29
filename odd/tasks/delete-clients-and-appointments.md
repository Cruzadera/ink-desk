# Delete clients and appointments (issue #47)

Branch `feature/47-inkdesk-delete-clients-and-appointments`. Delivery: one PR. Tests: `npm test` (Vitest), full gate `npm run check`.

## Specs

- S1. "Deleting is permanent. It always asks for confirmation first, stating what will be removed." "Cancelling the confirmation deletes nothing."
- S2. "Deleting is different from archiving a client and from cancelling an appointment. Both keep the history and stay available." "This replaces the current rule that clients and appointments are never deleted."
- S3. "An appointment can be deleted, and it disappears from the agenda, the history and the earnings."
- S4. "Deleting an appointment keeps the client and the tattoo. Its progress photos stay in the tattoo."
- S5. "Deleting an appointment that was changed since it was opened is refused, as editing it already is."
- S6. "A client can be deleted, active or archived, and no longer appears in lists or search."
- S7. "Deleting a client also deletes their tattoo projects, appointments and images, including the stored image files." "After deleting a client, none of their projects, appointments, images or stored files remain."
- S8. "Data of other clients is not affected."
- S9. "Export and restore still work after a deletion."

Out: "deleting a tattoo project on its own, bulk deletion or a \"reset all data\" action, trash and undo."

## Tasks

- [x] T1. Delete an appointment: API with version check, screen action and confirmation, docs (S1-S5, S9). Inline. cad5b63
- [x] T2. Delete a client: API, stored files, screen action and confirmation, docs (S1, S2, S6-S9). Inline. bcbb660, 73af03f
- [x] T3. Full check, browser run and independent verification (S1-S9).

Design: no migration. `DELETE /appointments/:id?version=N`; `DELETE /clients/:id` with `GET /clients/:id/deletion`
for the counts the confirmation states. D1 and R2 share no transaction, so a client deletion hides the images
(`pending`), removes their files and only then the rows in one transaction: a failure leaves rows that a retry
finishes, never files without a row.

Risk: item 1 (irreversible deletion of stored data).

## Log

- L1 (2026-12-29). "/issue-dev 47"
- L2 (2026-12-29). Baseline on `7bc0ca6`: 334 tests pass. RDD off (global), so no native review.
- L3 (2026-12-29). RED observed for the API and screen tests of T1 and T2; `npm run check` passed at each commit.
  Browser run with fictitious data, phone and computer, light and dark: confirmation, dismissing, a refused stale
  deletion, a failed one repeated, active and archived clients.
- L4 (2026-12-29). Independent verification: S2-S9 met, one blocker on S1 (after a failed client deletion the
  confirmation counted no images). Fixed in 73af03f with a RED test; `npm run check` passed with 367 tests.
- L5 (2026-12-29). Accepted, not changed: a failed client deletion leaves its images hidden until it is repeated;
  an upload started in the same instant as a deletion can leave a `pending` row without files; importing the same
  calendar again brings back deleted appointments (documented).
- L6 (2026-12-29). Recheck of the blocker at 73af03f: none left. The failure message also shows when the request never
  reached the server; it says "puede", and repeating is still the right action.
- L7 (2026-12-29). Merged `main` at 8e7d156 (PR #50, way back on the title line). Conflicts resolved keeping both;
  `npm run check` passed with 395 tests and both deletions were run again in the browser.
