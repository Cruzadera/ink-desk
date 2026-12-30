# Export and restore (APP-05)

How to take the studio data out of one environment and recover it in a clean one (DT09).

## The package

```text
<directory>/
  manifest.json            format version, row counts, size and SHA-256 of every file
  database.sql             native D1 dump: schema, data and applied migrations
  files/images/<id>/...    stored files, under the same keys as in R2
```

- Scope: every D1 table, and the files of the `images` table. A new table is included automatically; a new
  table that stores files must also be added to `storedFiles` in [portability.ts](../scripts/portability.ts).
- Abandoned uploads keep their row and whatever files had arrived, so they can be retried after a restore.
- Secrets are not part of the data and are never exported: set them again in the new environment
  (see [access.md](access.md)).
- The package is **not encrypted** and will hold personal data. It is readable only by your user. Keep it
  off shared disks, never commit it (`exports/` is ignored) and delete it when you no longer need it.
  Scheduled, encrypted backups: [backups.md](backups.md).

## Export

```sh
npm run export -- exports/2026-12-27
```

This reads the local environment. For production add `--env production --remote`; the database does not
answer other requests while it is being dumped. The directory must be new or empty. A directory without
`manifest.json` is an unfinished export: delete it and export again.

An export fails if its own dump cannot be loaded back. This happens when a table references one created after
it: keep parents first in migrations, including those that rebuild a table.

Checksums detect corruption, not tampering: restore only packages you exported.

## Restore

The target database must be empty, with **no migrations applied**: the dump creates the schema. For a local
proof, use a fresh clone:

```sh
npm ci
npm run restore -- /path/to/package
npm run dev
```

For a new Cloudflare environment, create the bucket and the database (see [images.md](images.md)), skip the
migration step and run `npm run restore -- /path/to/package --env production --remote`.

Before writing anything, the restore checks the format version and every checksum, and loads the dump into a
throwaway local database. A dump that does not load, or that reaches for other files, is stopped there, and so is
a package where an image lost a file or that lists a file no image uses.

It never replaces a stored file: it stops if the target holds a different one under the same key. If it stops
while uploading files, run it again; identical files are skipped. If it fails while loading the database,
discard that database and create an empty one.

`--config <path>` selects another wrangler configuration; local data lives in `.wrangler/` next to it.

## Compare before and after

Export the restored environment and compare both packages. Only the manifest creation date may differ, and, when one side is
a real Cloudflare database, the order of the statements in `database.sql`.

```sh
npm run export -- exports/after
diff -r --exclude=manifest.json exports/before exports/after
```

## Without Cloudflare

`database.sql` is plain SQL that SQLite loads as it is (`sqlite3 inkdesk.db < database.sql`), and `files/`
holds ordinary files. The dump is tied to SQLite: moving to PostgreSQL is a conversion, out of scope here.

## Evidence and limits

Proven on the local D1 and R2 emulation with fictitious data: `npm test` seeds two images and two related
tables, restores them into an empty environment, reads the images through the API and compares a second
export with the first. A production export was restored into a clean local clone on 2026-12-30.

Against Cloudflare, files are transferred one `wrangler` call at a time, which is fine for a small set but slow
for thousands of images. With `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `CLOUDFLARE_ACCOUNT_ID` set,
`--remote` exports and restores use the R2 S3 API instead.
