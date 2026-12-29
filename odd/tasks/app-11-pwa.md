# Install and update the PWA (issue #13)

Branch `feature/13-inkdesk-install-and-update-the-pwa`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`, full gate `npm run check`.

## Specs

- S1. "The PWA installs with its icon and guided steps on iPhone and iPad." "The installed app uses the studio logo (#24)."
- S2. "The session is usable after reopening."
- S3. "An update loses no data and leaves no incompatible version running." DT10: "Prompt to reload".
- S4. "Offline, a notice is shown and no save is reported as successful."
- S5. "The cache holds the application, not client data."

Out: "offline access to the agenda, clients or photos".

## Tasks

- [x] T1. Update prompt, offline notice, install steps in Settings, `no-store` API answers, docs (S1-S5). Inline.
- [x] T2. Full check, browser run of update and offline, independent verification (S1-S5). Inline.
- [ ] T3. Installation, reopening and update on a real iPhone and iPad (S1-S3). Owner, after deploy.

Risk: item 5 (the service worker decides which version devices run).

## Log

- L1 (2026-12-29). "/issue-dev 13"
- L2 (2026-12-29). RED: update, notice, install and `no-store` tests failed before the code. Browser at 390px
  (local build): offline save refused with a notice, cache holds only app files, new version waits for the tap.
  RDD off (global), so no native review.
- L3 (2026-12-29). Independent verification found one blocker (S3): on the first launch no worker controls the
  page and "Actualizar" stayed on "Actualizando…". Fixed with a RED test and reproduced as fixed in the browser.
- L4 (2026-12-29). Accepted, not changed: an update drops unsaved text after the warning; the button stays
  enabled while a form is saving or a failed upload waits for retry. Only one write path was tried offline in
  the browser; the others were read in the code.
