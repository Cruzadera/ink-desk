# Backups and quotas (APP-12)

One encrypted copy of the studio data every night, outside the Cloudflare account. The copy is the
[export package](portability.md), stored with [restic](https://restic.readthedocs.io/) in Backblaze B2 (DT08).

| Setting | Value |
| --- | --- |
| When | Every night at about 23:00, `Europe/Madrid` |
| Kept | 2 copies: the last one and the one from the day before it |
| Data loss at most | 24 hours |
| Destination | Private Backblaze B2 bucket, EU Central |
| Runs in | GitHub Actions, private repository `inkdesk-backup` |
| Responsible | The owner |

The schedule is in that private repository; what it runs is [scripts/backup.sh](../scripts/backup.sh).

## Setup

1. **Backblaze B2**: create the account in the **EU Central** region (it cannot be changed later), a **private**
   bucket, and an application key with read and write access to that bucket only, with **Allow List All Bucket
   Names** ticked (the S3 API needs it). In the bucket's lifecycle settings choose **Keep only the last
   version**, or the files that retention removes keep using space.
2. **R2 token** (Cloudflare dashboard, R2, Manage API tokens): **Object Read only**, for
   `inkdesk-production-files` only.
3. **D1 token** (Cloudflare API tokens, custom token): **Account / D1 / Edit**. An export needs it. It can also
   change the database, so keep it only in the repository secrets.
4. **Encryption password**: long and random, kept in a password manager. Without it no copy can be read.
5. **Repository secrets** (Settings, Secrets and variables, Actions):

   | Secret | Value |
   | --- | --- |
   | `B2_ENDPOINT` | The bucket's endpoint, without `https://` |
   | `B2_BUCKET` | The bucket name |
   | `B2_KEY_ID`, `B2_APPLICATION_KEY` | The application key |
   | `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | The R2 token |
   | `CLOUDFLARE_ACCOUNT_ID` | The account ID |
   | `CLOUDFLARE_API_TOKEN` | The D1 token |
   | `RESTIC_PASSWORD` | The encryption password |

Run the workflow once by hand (Actions, Nightly backup, Run workflow) and restore that copy before relying on it.

## When a backup fails

GitHub emails the person who last changed the schedule when a scheduled run fails: keep that notification on
(GitHub settings, Notifications, Actions). The database does not answer other requests while it is exported.

With 2 copies, something deleted by mistake can only be recovered until the second night after it.

A run that never starts sends nothing: the monthly review below checks the date of the last copy.

## Restore from B2

On a computer with restic, set `RESTIC_REPOSITORY` (`s3:https://<endpoint>/<bucket>`), `RESTIC_PASSWORD`, and
the B2 key as `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Then:

```sh
restic snapshots --host inkdesk
restic restore latest --host inkdesk --target ./exports/recovered
npm run restore -- ./exports/recovered
```

The private repository's **Restore check** workflow does this on a clean runner, without any Cloudflare
credential, and compares the result with the copy.

Restoring by hand fills a clean local environment. For a new Cloudflare environment follow
[portability.md](portability.md#restore). With many images, set `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
(a token that can write to the new bucket) and `CLOUDFLARE_ACCOUNT_ID`: files then go through the S3 API
instead of one `wrangler` call each. Delete `./exports/recovered` afterwards: it holds personal data (git ignores
`exports/`).

## Monthly quota review

The owner, in the first week of each month. Investigate anything at about **70%** (DT10).

| What | Limit | Where to look |
| --- | --- | --- |
| Last successful backup | Yesterday or today | Actions runs of `inkdesk-backup` |
| Latest copy restores | It passes | Run the Restore check workflow |
| Stored images | 8 GB, enforced by the app on uploads | R2 bucket size |
| R2 free storage | 10 GB | R2 bucket size |
| D1 database size | 500 MB per database on the free plan | D1 dashboard |
| Backup size | 10 GB free | B2 bucket size |
| Actions minutes | 2,000 a month for private repositories on GitHub Free | GitHub billing |

A billing alert is not a spending cap. Each image is limited to 20 MB and all of them together to 8 GB
([images.ts](../src/shared/images.ts)).

## Evidence

- 2026-12-30: first export of production and restore into a clean local clone, by hand: passed. Export 73 s,
  restore 125 s.
- 2026-12-30: first runs from GitHub Actions. One failed on a space left in `B2_ENDPOINT` and was marked as
  failed; after fixing the secret the backup passed, in about 1 minute.
- 2026-12-30: restore from B2 into a clean environment (Restore check): passed, data and files match. Download
  6 s, restored in 90 s, the whole run under 3 minutes.
- **Pending**: the first run on schedule, and confirming that the failure email arrives.
