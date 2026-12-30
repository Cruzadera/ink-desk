# Automate backups and watch quotas (issue #14, APP-12)

Branch `feature/14-inkdesk-automate-backups-and-watch-quota`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`
(Vitest), full gate `npm run check`. The nightly workflow lives in the private repository `Cruzadera/inkdesk-backup`.

## Specs

- S1. Owner: "yo haria una copia de seguridad diaria al final del dia mejor". One run per day, at about 23:00
  `Europe/Madrid`.
- S2. Destination outside the provider account, encrypted: restic to Backblaze B2 (EU Central). Keep 2 copies: the
  last one and the one before it.
- S3. "Data and photos from a real backup are restored in a clean environment, with the time recorded." The copy is
  the package `npm run restore` already reads. Production files are read through the R2 S3 API with a read-only
  token. Without R2 S3 credentials, export and restore behave as before.
- S4. "A failed backup is detected and reported to a named role." The role is the owner, by GitHub's failed-run
  email.
- S5. "Quotas are reviewed and uploads are bounded." Monthly review by the owner; investigate at about 70% (DT10).
  Upload limits already exist (`src/shared/images.ts`).

Out of scope: "changing hosting provider."

## Tasks

- [x] T1 (S3) inline: read and write stored files through the R2 S3 API when credentials are present. Commit 240e10d.
- [x] T2 (S2, S4, S5) inline: `scripts/backup.sh`, retention and `docs/backups.md`. Commit 03a8b35.
- [x] T3 (S1, S4) inline: scheduled workflow in the private repository. In `inkdesk-backup`, pushed.
- [x] T4 (S3, S4) inline: first real run, restore from B2 with the time recorded, and one detected failure. Waits
  for the owner's B2 account, tokens and repository secrets.

## Log

- L1 (2026-12-29, user): "Develop this issue with Organic Driven Development (ODD). The owner authorized local
  implementation of this issue by launching it."
- L2 (2026-12-29): paused by the owner until after the pilot.
- L3 (2026-12-30, user): "Ya voy a retomar esta issue de la copia de seguridad, necesito que mires primero como va
  el R2 de cloudflare". Production was far below every limit.
- L4 (2026-12-30, user): "7 diarias me parece demasiado exagerado, yo haria una copia de seguridad diaria al final
  del dia mejor." Clarified that 7 is how many daily copies are kept; the owner then accepted the design.
- L5 (2026-12-30): first real export (73 s) and restore into a clean local clone (125 s) passed. Same rows and files;
  only the statement order in `database.sql` differed.
- L6 (2026-12-30, user): "si" to creating the private repository. Created empty.
- L7 (2026-12-30): `--keep-weekly 4` reached back only 17 days in a test, so the rule is now
  `--keep-within-weekly 1m`, which matches what the owner was told.
- L8 (2026-12-30): `npm run check` passed (516 tests). Local end to end with restic 0.16.4: backup, restore from the
  repository and `npm run restore` passed; a missing stored file made the run fail with no new copy.
- L9 (2026-12-30): an independent verifier found five minor problems, all fixed: restore folder not ignored by git,
  `check` blind to damaged data, a delayed run replacing a day's copy, a trial run able to replace a production copy,
  and a missing bucket read as a missing file. Known, not changed: a dump that does not load prints `wrangler`
  output, which can quote rows, into the private Actions log. Whatever is merged into `main` runs nightly with every
  secret.
- L10 (2026-12-30, user): "Por cierto, las copias de seguridad solo vamos a conservar 2 anteriores no 4", and then
  chose 2 weekly copies instead of 4, keeping the last 7 days.
- L11 (2026-12-30, user): "Entonces no, me referia 2 en total, la ultima y una anterior". Replaces L10:
  `--keep-daily 2`, counted by day so a second run on one day does not remove the previous day's copy.
- L12 (2026-12-30): PRs #60 and #61 merged. First run 52721142394 failed (space in `B2_ENDPOINT`); 52721691500 and
  52722451714 passed. Restore check 52722665075 passed: download 6 s, restore 90 s. Not observed yet: the failure
  email and a scheduled run.
- L13 (2026-12-30, user): "Cuando termines de hacer todo, sacas release nueva y sube a prod".
