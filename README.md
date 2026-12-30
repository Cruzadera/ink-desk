# InkDesk

A private PWA for managing tattoo appointments, clients, and design references, built for iPhone and iPad.

## Status

The project base is in place: an installable app shell with navigation between placeholder screens, a health endpoint and private access for listed
accounts, and private image upload and viewing (see [docs/images.md](docs/images.md)). Neither is verified on an iPhone
or iPad yet, and images have not been tried on a deployment. The technical decisions for V1 are approved and recorded in
[docs/technical-decisions.md](docs/technical-decisions.md): React, TypeScript and Vite; a Hono API on Cloudflare Workers;
D1 and private R2 storage; access through Cloudflare Access.

The interface has phone, tablet and computer layouts. It follows the device's light or dark theme; Settings can force
either one. The design rules are in [STYLE_GUIDE.md](STYLE_GUIDE.md).

## Local development

Requires Node.js 22.19 or newer (see `.nvmrc`) and npm. No Cloudflare account, secret, or real data is needed.

```sh
npm ci
npm run db:migrate:local
npm run dev
```

Open http://localhost:5173. The agenda opens first; the screens of the sketches are still empty placeholders.
**Ajustes** (`/settings`) reports that the server is available in the `local` environment, and
http://localhost:5173/api/health returns `{"status":"ok","environment":"local"}`.

To try the production build, including the service worker (its API stays closed without Cloudflare Access,
see [docs/access.md](docs/access.md)):

```sh
npm run build
npm run preview
```

## Installing and updating

**Ajustes** shows the steps to add the app to the home screen of an iPhone or iPad. Only the app itself is cached:
data and images always come from the server, and nothing can be saved without a connection. A new version waits
until **Actualizar** is tapped; the app looks for one each time it returns to the front.

## Deleting

A client or an appointment can be deleted from its menu, after confirming. It is permanent: there is no trash or
undo. Deleting a client also removes their tattoos, appointments, images and stored files; deleting an appointment
keeps the tattoo and its photos. Archiving a client and cancelling an appointment keep the history.

## Import from Google Calendar

**Ajustes**, **Importar citas** brings in, once, the appointments of a calendar export (`.ics`): see
[docs/calendar-import.md](docs/calendar-import.md).

## Pilot

What has to be decided and checked before real client data is entered, the manual Google Calendar copy and the
continuity criterion are in [docs/pilot.md](docs/pilot.md).

## Checks

`npm run check` runs types, lint and formatting, tests, and the build. GitHub Actions runs the same steps on pull
requests and on `main`. `npm run format` fixes formatting.

## Export and restore

`npm run export -- <directory>` writes the data and images to a versioned package and
`npm run restore -- <directory>` recovers it in an empty environment: see [docs/portability.md](docs/portability.md). Nightly encrypted backups: [docs/backups.md](docs/backups.md).

## Structure

| Path         | Content                                                                |
| ------------ | ---------------------------------------------------------------------- |
| `src/web`    | React interface                                                        |
| `src/api`    | Hono API; `index.ts` is the Cloudflare Workers entry point             |
| `src/shared` | Domain types, with no provider or framework imports (enforced by lint) |
| `scripts`    | Export and restore                                                     |

## Configuration

Non-secret values live in [wrangler.jsonc](wrangler.jsonc): the top level is the local environment and
`env.production` is production (`npm run build` selects it). Secrets never go in the repository.

## Portability

`src/api/app.test.ts` serves the API over HTTP with plain Node, outside Workers. It runs with `npm test`.

Automatic deployment is not set up yet: it needs a Cloudflare account and a GitHub secret.

The scope, business rules, and execution order are tracked in [issue #1](https://github.com/Cruzadera/ink-desk/issues/1).
Scenarios, sketches and the open questions for the artist are in [docs/validation.md](docs/validation.md).
