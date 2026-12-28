# APP-08: redesign the interface around the tattoo designs (issue #33)

Branch `feature/33-inkdesk-redesign-the-interface-around-th`, one PR for the issue, test runner `npm test` (vitest), all checks `npm run check`.
Approved mockup: https://claude.ai/artifact/P9w7bGyjcYpcgKcrWF2UkT

## Specs

- S1 "Cream page with white windows, without borders. Lists are divided by a thin line."
- S2 "Images lead: clients and tattoos are recognised by their design, and the final design is the largest element of the tattoo record." "The agreed final design is easy to reach."
- S3 "One gold action per screen; the rest are discreet. Soft corners instead of pills."
- S4 "One typeface, Outfit, bundled with the app, with firmer titles than today."
- S5 "The logo heads the navigation on a tablet and a computer, and the main screen on a phone."
- S6 "Status is shown with a mark and its name, never by color alone."
- S7 "Dark theme with the same structure."
- S8 "Provide the image each client and tattoo shows in lists, and a fallback when there is none." "A client or tattoo without images still looks finished."
- S9 "On a computer, the client list and the open client are visible together."
- S10 "Text passes WCAG AA, and nothing scrolls sideways at 390px." "No existing function is lost."
- S11 "STYLE_GUIDE.md describes the new rules." Interface copy in Spanish.
- Out of scope: "the agenda and appointments, which do not exist yet; #10 and #11 build them with this style."
- Evidence: "Screenshots of the three layouts in both themes, and the owner's local validation before publishing."

Assumptions (not asked by the issue):

- A tattoo shows its final design, else its newest image; a client shows the image of their newest tattoo that has one.
- Without an image, a list shows initials.
- As in the mockup, the navigation has Agenda, Clientes and Ajustes; "Nueva cita" stays as the gold action of the Agenda.

## Tasks

- T1 — S8 — cover image and tattoo count in the client and tattoo lists (API) — inline — done, eeb22fa
- T2 — S1-S7, S9, S10 — theme, navigation and screens — inline — done, 07fb3e9
- T3 — S11 — style guide — inline — done, 07fb3e9
- T4 — S1-S11 — browser check in three layouts and both themes — inline — done

## Log

- L1 (2026-12-28) Original request: `/issue-dev 33`.
- L2 (2026-12-28) The branch was 7 commits behind `origin/main` (without #9); fast-forwarded before any change.
- L3 (2026-12-28) "antes de subir nada levantame el entorno local y lo valido yo"
- L4 (2026-12-28) RED then GREEN for the list covers and the new views; `npm run check` passes. Browser, local emulation,
  fictitious data: six screens in phone, tablet and computer, both themes, no sideways scroll or console errors; search,
  archive and restore, final design viewer and upload work. Not tried on real devices.
- L5 (2026-12-28) Differences from the mockup: "Editar" on a phone tattoo sits under the title, not over the image.
  Waiting for the owner's validation before any push.
- L6 (2026-12-28) "todo OK por mi parte". The independent verifier then found two phone defects (archive button spilling out, "Volver" covering
  messages); both fixed and checked at 390px, `npm run check` passes (180 tests). Left as is: an archived tattoo still counts and can
  give the client its image; nothing happens on tapping the final design if the image list failed to load.
