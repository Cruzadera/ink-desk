# APP-07: organize tattoo projects (issue #9)

Branch `feature/9-inkdesk-organize-tattoo-projects`, one PR for the issue, test runner `npm test` (vitest), all checks `npm run check`.

## Specs

- S1 Record: "A project records description, body area, size, status and notes." Client required, "A client has many projects". Style "Optional". "Every tattoo detail is optional." Notes: "No automatic health data".
- S2 "Project status: pending, in progress, finished or archived." "A project can be archived."
- S3 Attachments: "References and sketches can be attached and opened." "General references belong to the project."
- S4 "Two projects of the same client do not mix attachments or notes."
- S5 "The final design agreed with the client must be kept in the record: today it only lives in the WhatsApp chat."
- S6 "The export and restore proven in #7 covers the data added here".
- S7 STYLE_GUIDE.md applies: three layouts, both themes, interface copy in Spanish.
- S8 Added by the owner: "que el fondo no sea totalmente blanco, que sea un blanco hueso o crema que pegue con el tono amarillo ya existente en la app", "para el modo claro".
- Out of scope: "session-specific notes and photos, delivered in APP-10".

Assumptions (not asked by the issue):

- A new project is pending; archiving is choosing the archived status, and it can be changed back.
- The final design is one of the project's images, marked from its viewer; one per project.
- Removing an attachment is not included.

## Tasks

- T1 — S1-S6 — `projects` and `project_images` tables, API, image linking, export proof — inline — done, 49932d1
- T2 — S1-S5, S7 — record, form and attachment screens — inline — done, 3223806
- T4 — S8 — cream background in the light theme, style guide — inline — done, 6fc95d2
- T3 — S1-S8 — browser check in the three layouts and both themes — inline — done

## Log

- L1 (2026-12-28) Original request: `/issue-dev 9`.
- L2 (2026-12-28) "Amplia el scope, y es que el fondo no sea totalmente blanco, que sea un blanco hueso o crema que pegue con el tono amarillo ya existente en la app, no se si me entiendes, y esto aplicaria evidentemente para el modo claro"
- L3 (2026-12-28) "antes de subir nada tengo que validar yo como ha quedado"
- L4 (2026-12-28) The API test file was written first; its RED run did not count (dependencies were not installed). `npm run check` passes.
- L5 (2026-12-28) Browser, fictitious data, local emulation: create client and project, upload an image, mark it as
  final design; phone light, computer light, tablet dark. Not tried on real devices or a Cloudflare account.
- L6 (2026-12-28) Settings still lists every image, those of projects included.
- L7 (2026-12-28) "vale el fondo de la app me gusta el color crema que has dado pero necesito que hagas como ventanas en las
  pantallas y dichas ventanas si tengan el fondo blanco. Porque ahora queda un poco raro el logo". S8 now means: cream
  page, screen content in white windows; the dark theme keeps its colors. Done, `npm run check` passes (175 tests),
  checked in the browser. Waiting for the owner's validation.
- L8 (2026-12-28) "Si esta bien, pero me sigue sin convenver el diseño no lo veo demasiado pulido ni profesional. Podrias
  enviarme tu una propuesta?" and to follow the artist's criteria. Mockup prepared, no code changed:
  https://claude.ai/artifact/P9w7bGyjcYpcgKcrWF2UkT. Waiting for the owner's decision.
- L9 (2026-12-28) Owner approved the mockup: "Si cierra antes esta issue y crea una nueva para cambiar el diseño". The redesign is
  issue #33; this branch is delivered as it is.
