# APP-05: prove export and restore (issue #7)

Branch `feature/7-inkdesk-prove-export-and-restore`, ask-on-risk, vitest. Local proof only: no remote
Cloudflare resources are read or written.

## Specs

Quoted from issue #7. "Recover a fictitious related data set together with its images."
"Out: a full PostgreSQL migration and scheduled backups (APP-12)."

- S1 "The package is versioned and includes a manifest with integrity checks."
- S2 "Identifiers and relationships stay stable."
- S3 "Data and images are restored in a clean environment."
- S4 "The native export is kept."
- S5 "The portability agreed in DT09 is demonstrated." DT09: native SQL dump + files + manifest with version
  and checksums, no JSON export.
- S6 "Agree export scope, format and handling of secrets." Scope: every D1 table and the stored files of the
  images. Secrets are never part of the package.
- S7 "Document the procedure." Evidence: "Before/after comparison and instructions."

## Tasks

- [x] T1 (S1-S6) Export and restore script with tests on the local emulation. Inline. Commit a5dfdc4.
- [x] T2 (S7) Procedure and evidence. Inline. Commit a5dfdc4.

## Log

- L1 (2026-12-27) Request: "Develop this issue with Organic Driven Development (ODD). The owner authorized local
  implementation of this issue by launching it."
- L2 The issue says DT09 is pending; `docs/technical-decisions.md` records it as approved on 2026-12-25.
- L3 Branch fast-forwarded to `origin/main` to include APP-04 (#6). Baseline `npm run check` passed.
- L4 Probe on the local emulation: `wrangler d1 export` has no `--persist-to`, so an environment is selected with
  `--config`; the dump restores into an empty database and fails on a used one.
- L5 T1: tests first; the only RED before the first implementation was the missing module.
- L6 T2: `docs/portability.md`. CLI run on fictitious local data: export, restore into a new environment, export
  again; `diff -r --exclude=manifest.json` found no difference and a second restore was refused.
- L7 Independent verifier (items 1 and 2) found two blockers: a hostile dump could create or empty files on the
  computer during validation with `node:sqlite`, and `database.sql` was readable by other users. RED: four tests
  failed (hostile `ATTACH` and `VACUUM INTO`, unused manifest key, data that cannot be restored) plus the
  permissions test. Fixed by validating in a throwaway local D1 and setting permissions. GREEN:
  `npm run check`, 93 tests. Recheck: both blockers closed.
- L8 Known limits, not changed: integers above 2^53 and very large text values do not survive the D1 dump (not
  reachable with the current columns); a symlink inside a package is followed; checksums do not detect tampering.
- L9 Native review not run: receipt-driven development is off (global). `--remote` was never run.
