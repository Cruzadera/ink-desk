# Technical decisions (APP-00)

Status: **all ten decisions approved** (DT07 and DT09 differ from the proposal; the register is authoritative). Researched on 2026-12-25 for issue #1, against roadmap v1.2.
Any change to a decision needs the owner's explicit approval again.

## How to read this

- Quotas and terms come from vendor pages read through a summarising tool. Re-check exact wording before relying on a legal clause.
- *Excerpt*: seen only as a search excerpt. *Unverified*: no official statement found or checked.
- Comparisons of frameworks and effort are engineering judgement, not measurements.
- **Familiarity** (required by APP-00) has not been assessed for any option. The owner fills it in.
- The functional validation with the artist (APP-01) is still pending. R06-R13 are proposals.

## Decision register

| ID | Topic | Proposal | Needed by | Decision | Date / confirmation |
|---|---|---|---|---|---|
| DT01 | Interface | React + TypeScript + Vite | APP-02 | **Approved**: React + TypeScript + Vite | 2026-12-25, owner answer in chat |
| DT02 | Backend | Hono, portable between Workers and Node | APP-02 | **Approved**: Hono | 2026-12-25, owner answer in chat |
| DT03 | V1 hosting | Cloudflare, only if a card on file is acceptable | APP-02 | **Approved**: Cloudflare, card on file accepted (R2 overage is billable) | 2026-12-25, owner answer in chat |
| DT04 | Data | D1 (SQLite) | APP-02 | **Approved**: D1 | 2026-12-25, owner answer in chat |
| DT05 | Access | Cloudflare Access | APP-03 | **Approved**: Cloudflare Access | 2026-12-25, owner answer in chat |
| DT06 | Files | R2, private, with app-side quotas | APP-04 | **Approved**: private R2 | 2026-12-25, owner answer in chat |
| DT07 | Development and deployment | One repository, local + production, manual deploy | APP-02 | **Approved**: one repository, CI and automatic deploy from `main` (differs from the proposal) | 2026-12-25, owner answer in chat |
| DT08 | Backups | Daily export to a second provider | APP-12 (destination before real data) | **Approved**: daily encrypted copy to Backblaze B2 | 2026-12-25, owner answer in chat |
| DT09 | Portability | Versioned export: SQL + JSON + file manifest | APP-05 | **Approved**: native SQL dump + files + manifest with version and checksums, no JSON export (differs from the proposal) | 2026-12-25, owner answer in chat |
| DT10 | PWA and operation | Cache the app shell only, online writes | APP-08, APP-11 | **Approved**: the proposed package | 2026-12-25, owner answer in chat |

## Read this first: the main trade-off (DT03, DT04, DT06)

No option checked gives free file storage, EU data location and no payment method, all verified at once.

| | A. Cloudflare | B. Supabase + static hosting |
|---|---|---|
| Card | Required for R2 and for Access, even within free usage | Unverified for the Free plan |
| Surprise bill | **Possible**: R2 excess is billed and has no hard cap | Over quota leads to pause, read-only or HTTP 402 |
| Idle behaviour | No pausing documented (unverified) | Pauses after 7 days of low activity |
| Free backups | D1 point-in-time restore, 7 days | None automatic |
| Files | 10 GB | 1 GB, 50 MB per upload |
| Database | 500 MB per database, 5 GB total | 500 MB Postgres |
| Later VPS move | Moderate: replace bindings and Access | Good for data; self-hosting the whole stack is heavy |

**Proposal: A**, because of the file allowance and no documented idle pause. It is only valid if the owner
accepts a card on file and billable R2 overage. Budget alerts notify but do not stop usage.
If "no possibility of a charge" is a hard requirement, choose B and accept the pausing and 1 GB of files.

Not viable for this studio:

- **alwaysdata Free**: ["You can't use the Free plan for profit"](https://help.alwaysdata.com/cloud/).
- **Vercel Hobby**: [personal or non-commercial use only](https://vercel.com/legal/terms).
- **Render Free**: [ephemeral disk and a Postgres that expires after 30 days](https://render.com/docs/free).
- **Firebase**: [file storage requires the billable Blaze plan](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024),
  and [Auth data is held in US data centres](https://firebase.google.com/support/privacy).

## DT01. Interface

Need: installable, touch-first app for iPhone and iPad (R02), with forms, an agenda and image viewing.

| Option | Cost | For | Against |
|---|---|---|---|
| React + TypeScript + Vite | Free | Largest ecosystem for calendar and form components | More boilerplate and a larger bundle |
| SvelteKit (static/SPA) | Free | Less code, small bundle | Smaller component ecosystem |
| Vue + Vite | Free | Middle ground | No specific advantage here |

Portability: all three produce static files that any host can serve.
Proposal: React. **If the owner already knows Vue or Svelte well, that outweighs this proposal.**

## DT02. Backend and runtime

Need: a small API with its own rules (overlaps, concurrency, private files), movable to Node (R11).

| Option | For | Against |
|---|---|---|
| Hono | Official support on [Workers](https://hono.dev/docs/getting-started/cloudflare-workers) and [Node](https://hono.dev/docs/getting-started/nodejs) | Smaller ecosystem than Express |
| Fastify on Node | Mature, typed, natural on a VPS | Does not fit Workers as-is |
| Supabase client + row policies (only with option B) | Little server code | Business rules live in the database, tied to Supabase |

Cost: all free. Workers Free allows [100,000 requests a day and 10 ms CPU per request](https://developers.cloudflare.com/workers/platform/limits/).
Proposal: Hono, with database and file access behind our own interfaces.

## DT03. V1 hosting

See the trade-off above. Third combination: Netlify Free + Neon Free + R2 or Backblaze B2.
[Netlify allows commercial use](https://www.netlify.com/platform/), but running out of its 300 monthly credits pauses all
projects (*excerpt*). [Neon Free](https://neon.com/docs/introduction/plans) gives 1 GB and suspends after 5 idle minutes,
and its production checklist advises against Free for production (*excerpt*). Netlify's function runtimes were not checked.
It adds a third vendor, so it is not proposed.

## DT04. Data

Need: clients, projects, appointments and attachments with relations (R01).

| Option | Free limits | Portability |
|---|---|---|
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) (SQLite) | 5M rows read and 100k written a day; [500 MB per database](https://developers.cloudflare.com/d1/platform/limits/) | [SQL export](https://developers.cloudflare.com/d1/best-practices/import-export-data/); direct fit for SQLite on a VPS |
| [Supabase Postgres](https://supabase.com/pricing) | 500 MB | Standard Postgres dump |
| [Neon Postgres](https://neon.com/docs/introduction/plans) | 1 GB, 100 CU-hours a month | Standard Postgres dump |

Proposal: D1. Risks: moving to Postgres later is a conversion, not a restore. The export blocks other requests while
it runs. Overlap prevention must be enforced by the application inside a safe write, and tested.
The EU jurisdiction [can only be set at creation](https://developers.cloudflare.com/changelog/post/2025-11-05-d1-jurisdiction/).

## DT05. Access

Need: only the artist gets in, including direct API calls (R09); sessions must be comfortable in an installed app.

| Option | Cost and limits | For | Against |
|---|---|---|---|
| [Cloudflare Access](https://www.cloudflare.com/plans/sase-zero-trust.md) | Free up to 50 users; [payment details required](https://developers.cloudflare.com/cloudflare-one/setup/) | No passwords or login code to own | Tied to Cloudflare; login flow inside an installed iOS app is unverified |
| [Better Auth](https://www.better-auth.com/docs/authentication/email-password) with Google sign-in | Free library | Portable | Needs a Google OAuth setup; CPU cost on Workers unverified |
| Better Auth with password | Free library | Portable, no external identity | Default hashing is likely too heavy for 10 ms CPU ([community report](https://github.com/better-auth/better-auth/issues/8860), not official) |
| Supabase Auth (option B) | 50,000 monthly users | Included | Tied to Supabase |

Proposal: Cloudflare Access, with the API also validating the Access token. Recovery: through the owner's account.
APP-03 must prove this on real devices; if it fails, fall back to Better Auth with Google sign-in.

## DT06. Files

Need: private references and sketches (R07), from Photos and Files, including HEIC.

| Option | Free limits | Portability |
|---|---|---|
| [R2](https://developers.cloudflare.com/r2/pricing/) | 10 GB-month, 1M write-class and 10M read-class operations; **excess billed** | S3 API, [copy with rclone](https://developers.cloudflare.com/r2/examples/rclone/) |
| [Supabase Storage](https://supabase.com/pricing) | 1 GB, 50 MB per upload | Separate from database backups |
| [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing) | 10 GB; card requirement unverified | S3 API (unverified here) |
| Disk on a VPS (V3 only) | Server disk | Plain files, our own backups |

Proposal: R2 with `eu` jurisdiction ([set at creation](https://developers.cloudflare.com/r2/reference/data-location/)),
private bucket, files served only through the authenticated API, per-file and total limits enforced by the app.
Resize on the device and generate a thumbnail. Open question for the artist: keep originals, and in which formats?

## DT07. Development and deployment

Need: reproducible local run, no secrets in the repository, fictitious data until the proof passes.

| Option | For | Against |
|---|---|---|
| One repository, local emulation + production, manual deploy | Simplest | Deploys depend on one person |
| Same, plus CI checks and automatic deploy from `main` | Repeatable | Needs a deploy secret in GitHub |
| Add a separate staging environment | Safer migrations | More resources to maintain |

Cost: free within each provider's limits (GitHub Actions quota unverified).
Proposal: the first option for the technical proof; add CI checks early and revisit automatic deploy before the pilot.

## DT08. Backups

Need: recover data and images after provider or account loss (R10). Roadmap targets: daily copy, 7 daily and
4 weekly versions, at most 24 hours lost, recovery within 4 hours.

| Destination (outside the main provider) | Free allowance | Caveat |
|---|---|---|
| [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing) | 10 GB | Card requirement unverified |
| Google Drive | 15 GB shared with mail and photos (*excerpt*) | Needs OAuth or manual export |
| [Oracle Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/freetier_topic-Always_Free_Resources.htm) | 20 GB (*excerpt*) | More setup |
| Owner's computer | Own disk | Only runs when the machine is on |

Proposal: Backblaze B2, encrypted copies, with a failure alert and a tested restore. Where the job runs depends on DT07.

## DT09. Portability

Need: change hosting without losing data or photos (R05, R11).

| Option | For | Against |
|---|---|---|
| Native SQL dump + files | Little work | Tied to the engine |
| Versioned package: SQL + JSON + file manifest with checksums | Verifiable, engine-independent | Must be maintained with the schema |

Proposal: the versioned package, with stable identifiers and no secrets. The early proof is a restore into a clean
local environment (APP-05); no full Postgres migration is built in advance.
A move to alwaysdata needs a paid plan (roadmap figure: from 5-6 EUR a month plus VAT, not re-verified).

## DT10. PWA and operation

| Topic | Proposal | Alternative |
|---|---|---|
| Offline (R13) | Cache the app shell only; block writes with a clear notice | Offline reads of the day's agenda: more work, personal data on the device |
| Updates | Prompt to reload | Silent update: risk of interrupting a form |
| Time | Store UTC, display in `Europe/Madrid` | Store local time plus zone: ambiguous around clock changes |
| Concurrency | Version number per record, idempotency key on create | Last write wins: rejected by the roadmap rules |
| Domain | Free subdomain for the prototype, decide an own domain before the pilot (yearly cost) | Stay on the subdomain |
| Language | Spanish interface (to be validated) | English |
| Quotas | Monthly review, investigate at 70% | Alerts only: they do not cap billing |

iOS notes: installed web apps keep their own storage counter and are
[not expected to be purged after 7 days](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/), but
[eviction is still possible](https://webkit.org/blog/14403/updates-to-storage-policy/), so the server is the source of truth.
Use a file input rather than live camera capture, which has [open bug reports](https://bugs.webkit.org/show_bug.cgi?id=252465).
WhatsApp opens with [`https://wa.me/<international number>`](https://faq.whatsapp.com/5913398998672934), digits only (*excerpt*).

## Data protection

Client names, phones and photos are personal data. An EU jurisdiction does not by itself meet the studio's obligations,
and does not show that all processing and logs stay in the EU. Do not record health information;
[Cloudflare's terms](https://www.cloudflare.com/terms/) require written consent for it.

## To verify in the technical proof

1. Access login and session expiry inside the installed app on iPhone and iPad.
2. CPU time per request on a deployed Worker.
3. Photo and HEIC upload, orientation and resizing on the real devices.
4. Export and restore of related records and images.
5. Overlap and concurrent edit rejection.

## Next step

Validate the three scenarios and sketches with the artist (APP-01), then create the project base (APP-02).
