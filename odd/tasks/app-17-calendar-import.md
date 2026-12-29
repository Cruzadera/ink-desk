# Import existing Google Calendar appointments (issue #22)

Branch `feature/22-inkdesk-import-existing-google-calendar`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`
(Vitest), full gate `npm run check`.

## Specs

- S1. Fields: "Client name" (required), "Phone" (required), "Date and start time" (required, from the event),
  "Tattoo description" (optional). No duration (the event end is ignored) and no price.
- S2. "One-off import. **No synchronization** with Google Calendar." From an `.ics` export file.
- S3. "Entries missing a required field are shown for review, never filled with invented data."
- S4. "Running the import again does not duplicate appointments."
- S5. "The rules of #10 apply; appointments with the same start are listed, not saved silently."
- S6. "Parse the export and show a preview with the entries to review." "Save the accepted entries, creating the
  missing clients."
- S7. "A fictitious export is imported with correct names, phones, dates and times." "Times are correct around a
  daylight-saving change."
- S8. "No real calendar export goes into the repository; tests use fictitious data."
- S9. Added by the owner (L3): the image upload "no deberia de estar ahi", in Ajustes. Images are uploaded
  from their tattoo or session.

Assumptions (not confirmed by the artist):

- A1. Entry format is invented (L2): name in the title, phone in the title or description, tattoo description
  in the description.
- A2. Same phone and same name is the same client. Same phone with another name is listed for review.
- A3. Entries of a client with the same non-empty description are sessions of one tattoo; without description
  each one gets a blank tattoo, as a booking does (#10).
- A4. Imported appointments are `pending`, past ones too. Recurring, all-day and cancelled events are listed and
  not imported.

## Tasks

- [x] T1. Read the export file (S1-S3, S7, S8). Inline. 86c2ca5
- [x] T2. Plan and save the accepted entries through the existing API (S3-S6). Inline. 302c89b
- [x] T3. Import screen from Ajustes, and docs (S2, S6). Inline. 302c89b
- [x] T4. Full check and browser run (S1-S9).
- [x] T5. Remove the image upload from Ajustes (S9). Inline. b039390

Risk: none (new screen; records are created through the existing endpoints).

## Log

- L1 (2026-12-29). "/issue-dev 22"
- L2 (2026-12-29). Asked for examples of how the artist writes entries, the owner answered: "generalas tu las
  citas con datos inventados". The format must be checked against real entries before the pilot.
- L3 (2026-12-29). "Amplia el scope, lo de la subida de imagenes no se por que esta en ajustes, no deberia de
  estar ahi". The API keeps accepting images without a tattoo; any already uploaded that way stay stored and
  are no longer shown.
- L4 (2026-12-29). RED: the parser and import tests failed before their modules existed. `npm run check` passed
  with 314 tests. Browser at 390px with the example file: five entries imported after completing a phone, the
  same file again added nothing, no sideways scroll; Ajustes has no upload and the tattoo upload saved an image.
  The removal (T5) has no automated test: the project has no DOM test setup. Not tried: a real export, a real
  iPhone or iPad.
