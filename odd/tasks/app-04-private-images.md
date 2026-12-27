# APP-04: private reference images (issue #6)

Branch `feature/6-inkdesk-validate-private-references-and`, ask-on-risk, vitest. Local implementation only:
Cloudflare resources, deployment and device tests belong to the owner.

## Specs

Quoted from issue #6 unless marked. "Out: organizing attachments by project, delivered in APP-07."

- S1 "Upload works from Photos and from Files on iPhone and iPad." (needs real devices)
- S2 "Orientation is correct and a thumbnail is shown."
- S3 "Size limits are enforced with a clear message." Owner approved (L2): 20 MB per file, 8 GB in total.
- S4 "A failed upload is reported and can be retried."
- S5 "HEIC is supported or a clear alternative is offered." Approved (L2): JPEG, PNG, WebP and HEIC; if the
  browser cannot read the HEIC, say so and ask for JPEG.
- S6 "Anonymous access to an image is denied."
- S7 Approved (L2): private R2; the original is stored untouched; the device generates a light view and a
  thumbnail; image data in D1. Fields: type (reference or sketch) and a stable file key.
- S8 "If uploads do not fit the free plan, stop dependent work and present alternatives with their cost."
  "Walkthrough on real devices and measured usage. Formats that were not checked are not reported as proven."

Assumption: the artist has not validated types or limits yet (issue #3).

## Tasks

- [x] T1 (S3, S5-S7) Storage and API: D1 migration, R2 objects, limits, format check, private reading. Inline.
- [x] T2 (S1-S5) PWA: pick, prepare on device, upload with retry, gallery and viewer. Inline.
- [x] T3 (S1, S5, S8) Setup, limits and device-test guide. Inline.
- [ ] T4 (S1, S5, S8) Owner: create R2 and D1, apply migration, deploy, test on devices, record usage. Pending owner.

## Log

- L1 (2026-12-27) Request: "Develop this issue with Organic Driven Development (ODD). The owner authorized
  local implementation of this issue by launching it."
- L2 (2026-12-27) Asked: "guardar el original sin tocar y generar en el dispositivo una vista ligera y una
  miniatura; aceptar JPEG, PNG, WebP y HEIC (si el navegador no puede leer el HEIC, se avisa y se pide JPEG);
  máximo 20 MB por archivo y 8 GB en total; datos de cada imagen en D1." Owner: "Sí, así (Recommended)".
- L3 The issue says DT06 is pending; `docs/technical-decisions.md` records it as approved on 2026-12-25.
- L4 Branch was 9 commits behind; fast-forwarded to `origin/main` to get APP-03 (#5). #5 device tests and #3 are
  still open.
- L5 Baseline `npm run check` passed before any change.
- L6 T1: `npm run check` passed with 55 tests (API tests run on the local R2 and D1 emulation); local migration
  applied. Tests were written together with the code, so no RED run was observed.
- L7 T2: RED, the upload tests failed without the module; GREEN, `npm run check` passed with 69 tests. Commits:
  ef86c87 (T1), 4c0800b (T2). Browser check (Chromium, 390 px, local): a JPEG with EXIF orientation 6 was stored
  upright (view 1365x2048, thumbnail 213x320); unreadable HEIC and a file above 20 MB showed their messages; a
  forced 503 showed the failure and `Reintentar` saved it; the original downloaded. Not checked: a real HEIC,
  PNG/WebP, Safari, iPhone, iPad.
- L8 Native review not run: receipt-driven development is off (global). Independent verifier pending (item 2).
- L9 Independent verifier: no blockers; S3, S4, S6, S7 met, S2 and S5 need real devices for full proof, S1 and S8
  pending T4. Two advisories fixed: a slow duplicate PUT could replace a stored original (RED test failed without
  the conditional write); losing the connection unmounted the images section and its `Reintentar` button (checked in
  Chromium). `npm run check` passed with 75 tests. Left as is: an AVIF with brand `mif1` is accepted as HEIC; a body
  without `Content-Length` is read before being rejected; reloading after signing in again means picking the file
  again, and the abandoned reservation keeps its space.
- L10 Next: owner approval to push and open a PR (`Refs #6`, not `Closes`), then T4.
- L11 (2026-12-27) Owner: "Ya se ha contestado la issue 2 asi que puede ser que tengas que hacer algo mas".
  Recorded answers (relayed by the owner, `docs/validation.md` on main): design images "JPG/PNG etc."; design app,
  sizes and originals pending; no offline need. No code change: S3, S5 and S7 keep the values approved in L2.
  Google login with a one-month session belongs to APP-03 (#5), not to this issue.
