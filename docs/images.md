# Private images (APP-04)

Reference images and sketches are stored in private R2 (DT06), with their data in D1 (DT04). Every request goes
through the API, which applies the same access check as the rest of the app (see [access.md](access.md)). The
buckets have no public URL: never enable one.

## What is stored

| File      | Content                          | Limit  |
| --------- | -------------------------------- | ------ |
| Original  | The chosen file, untouched       | 20 MB  |
| View      | JPEG made on the device, 2048 px | 2 MB   |
| Thumbnail | JPEG made on the device, 320 px  | 200 kB |

Accepted originals: JPEG, PNG, WebP and HEIC, recognised from their content. The total is capped at 8 GB, below
the 10 GB of the R2 free plan. The device must be able to read the image to make the copies; if it cannot read a
HEIC, the app asks for a JPEG instead. The artist has mentioned JPG and PNG designs; the design app, other formats, sizes and originals are still pending (issue #2).

Objects are stored as `images/<id>/original`, `view` and `thumbnail`; `<id>` is the stable key in the `images`
table. An upload that was abandoned stays `pending`, is never listed and still counts towards the 8 GB.
Images are deleted, with their stored files, only when their client is deleted; a single image cannot be
deleted yet.

## Local development

Run `npm run db:migrate:local` once (and after adding a migration), then `npm run dev`. R2 and D1 are emulated
under `.wrangler/`; no account is needed.

## Production setup (owner)

Do this before deploying a version that includes images. Jurisdiction can only be set at creation.

1. `npx wrangler r2 bucket create inkdesk-production-files --jurisdiction eu`
2. `npx wrangler d1 create inkdesk-production --jurisdiction eu`, then add the printed `database_id` to the
   production `d1_databases` entry in [wrangler.jsonc](../wrangler.jsonc). It is not a secret. If Wrangler offers to add the binding to the
   configuration, decline: it could add it outside `env.production`.
3. `npx wrangler d1 migrations apply DB --env production --remote`
4. `npm run build`, then `npx wrangler deploy`.

## Device test

Run on the installed app, on a real iPhone and a real iPad, with fictitious images only. Record only what was
tried.

| Check                                                  | iPhone | iPad |
| ------------------------------------------------------ | ------ | ---- |
| Upload a photo from Photos, portrait: thumbnail upright |        |      |
| Upload an image from Files                             |        |      |
| HEIC from Photos                                       |        |      |
| HEIC from Files                                        |        |      |
| PNG and WebP                                           |        |      |
| A file above 20 MB shows the limit message             |        |      |
| Upload with the network off, then retry                |        |      |
| Open the view and download the original                |        |      |
| An image URL opened without a session returns no image |        |      |

## Usage against the free plan

After the test, record R2 storage and operations, D1 size and rows read and written, and Worker CPU time for an
upload of a large photo, each next to the limit shown in the dashboard. Uploads hold one file of up to 20 MB in
memory and their CPU time on a deployed Worker is not measured yet. If anything does not fit, stop dependent work
and present alternatives with their cost.
