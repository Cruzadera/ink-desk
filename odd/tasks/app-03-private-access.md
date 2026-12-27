# APP-03: private access (issue #5)

Branch `feature/5-inkdesk-validate-private-access-on-ios`, ask-on-risk, vitest. Local implementation only:
the Cloudflare setup, deployment and device tests belong to the owner.

## Specs

From issue #5 (quoted) and DT05 (Cloudflare Access, API validates the token).

- S1 "Only the authorized account can enter the application." "An unauthorized account is denied." Changed by the
  owner (L7): the artist and the owner are both authorized (`ACCESS_ALLOWED_EMAILS`).
- S2 "Direct API requests without a session are denied." "Enforce authorization in the API."
- S3 "Sign-in, sign-out and session expiry work."
- S4 "It works in the PWA on iPhone and iPad." (needs real devices)
- S5 "Access can be recovered without public registration." Out: "public registration, client accounts and staff roles."
- S6 "Measured usage fits the chosen free plan." "If access does not fit the free plan, stop dependent work and
  present alternatives with their cost." (needs a deployment)

Assumption: local development stays usable without a Cloudflare account, only for loopback requests in the
`local` environment. Everything else fails closed.

## Tasks

- [x] T1 (S1, S2) API validates the Access token and the allowed email. Inline.
- [x] T2 (S3, S4) PWA sign-in, sign-out and expiry states; service worker lets Access routes through. Inline.
- [x] T3 (S3-S6) Setup, recovery and device-test guide. Inline.
- [ ] T4 (S4, S6) Owner: configure Access, deploy, test on iPhone and iPad, record usage. Pending owner.

## Log

- L1 (2026-12-27) Request: "Develop this issue with Organic Driven Development (ODD). The owner authorized
  local implementation of this issue by launching it."
- L2 Issue #5 says DT05 is pending; `docs/technical-decisions.md` records it as approved on 2026-12-25.
- L3 Dependency #3 (APP-01, validation with the artist) is still pending; it does not change the access code.
- L4 Baseline `npm run check` ran before any change.
- L5 RED: 23 tests failed before the code. GREEN: `npm run check` passed with 38 tests. Dev server: health 200,
  login 302. Production preview without Access: 503.
- L6 Independent verifier: no blockers. S1, S2, S5 met locally; S3 partial (browser recheck not run); S4, S6 need a
  deployment. Advisories: team keys are fetched on every request (include in S6 measurement); no `--host`.
  Regression test for unsigned token and bare cookie added.
- L7 (2026-12-27) Owner: "Permite que pueda las dos cuentas porque yo voy a tener que estar desarrollando y
  probando". T1 reopened and closed with a comma-separated allowlist; nothing was deployed, so the rename is safe.
- L8 Independent verifier on the allowlist: no blockers. Advisory, not changed: emails are compared with Unicode lowercasing.
- L9 (2026-12-27) Owner deployed to production with Access and the three secrets, and reported that sign-in on a desktop
  browser shows "Servidor disponible (entorno: production)". Device tests and usage measurement still pending.
- L10 (2026-12-27) Owner's checks on production (Android and desktop; no iPhone): sign-in with One-time PIN works, an
  unlisted email receives no code, sign-out shows the signed-out state. Owner: "ya he hecho yo todas las
  verificaciones, continua". Not reported one by one: expiry, the second account. Still pending: iPhone and iPad
  (S4) and usage figures (S6), so issue #5 stays open.
