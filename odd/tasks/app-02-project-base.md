# APP-02: portable project base (issue #4)

Branch `personal/issue-4`, delivery `ask-on-risk`, test runner `vitest`.

## Specs

- S1: "A minimal PWA and API that start locally, with per-environment configuration and change validation."
- S2: "The project starts locally by following the documented instructions."
- S3: "Only fictitious data is used and no secret is in the repository."
- S4: "The applicable technical decisions are approved and linked."
- S5: "Domain logic is isolated from provider-specific integrations."
- S6: "The portability test is defined with the owner." Defined as: API tests running on Node outside Workers.
- S7: "Checks pass in the agreed environments." CI checks: types, lint, tests, build, without secrets.
- S8 (approved tooling): npm; single package (`src/web`, `src/api`, `src/shared`); Cloudflare Vite plugin for local run; `vite-plugin-pwa`; Vitest; ESLint + Prettier; GitHub Actions; automatic deploy deferred.
- S9: out of scope: "sign-in, uploads and studio features". Forms, DB schema and agenda wait for issue #2.

## Tasks

- T1: PWA and API skeleton, environment config, tests (S1, S3, S5, S6, S8, S9). Inline. Done: 6a85da5, 2a4be59.
- T2: CI workflow and startup docs (S2, S4, S7). Inline. Done: 1030a63.

## Log

- L1 (2026-12-27): "Develop this issue with Organic Driven Development (ODD). The owner authorized local implementation of this issue by launching it." Ticket: issue #4 of Cruzadera/ink-desk.
- L2 (2026-12-27): owner approved the tooling in S8 and the portability test in S6 in chat before launching.
- L3: route inline (one unit, no writer trigger). Risk: item 5 (dependencies, CI), so an independent verifier runs.
- L4: TypeScript pinned to 6.0 because `typescript-eslint` 8.77 requires `<6.1.0` (latest is 7.1).
- L5: `@cloudflare/vite-plugin` 1.x (1.72.4) with `wrangler.jsonc`; 2.x (released in December 2026) requires the new `cloudflare.config.ts`.
- L6: RED observed (both test files failed on missing modules), then GREEN (5/5). `npm run check` passes; dev answers `local`, preview answers `production`, service worker caches the app shell only. RDD is off.
- L7: independent verifier: no blockers, S1-S9 met, S7 only locally (workflow never ran on GitHub). Fixed bare `/api` and lint gaps in 2a4be59.
- L8: open: update-reload prompt (DT10, APP-08); 4 moderate `npm audit` advisories in the build chain (`workbox-build`); automatic deploy (DT07) deferred. Next: owner reviews the workflow, then commit T2.
- L9 (2026-12-27): owner reviewed the workflow ("si lo veo bien, haz commit"); committed 1030a63 with IDH_GUARD_ALLOW_SENSITIVE=1. Nothing pushed; the workflow has not run on GitHub.
