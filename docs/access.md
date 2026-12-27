# Private access (APP-03)

Access to InkDesk is handled by Cloudflare Access (DT05). Access asks for the sign-in at the edge, and the API
validates the Access token again on every request: signature, team, application, expiry and allowed email.
There is no registration and no password in the app. Only the listed accounts get in: the artist and, while the
app is in development, the developer.

Dashboard menu names change; check them against the
[Cloudflare documentation](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/).

## Setup (owner)

Zero Trust asks for payment details even on the free plan. Check the current plan limits before accepting it.

1. Deploy the Worker (`npm run build`, then `npx wrangler deploy`). Until step 4 is done the API answers 503.
2. In the Worker's **Access** tab, protect **All traffic**. The wizard only offers **Cloudflare account** or
   **Email domain**: pick Cloudflare account, never a public domain such as `gmail.com`.
3. In the Access application, replace that policy with **Allow → Include → Emails** and only the authorized
   emails, enable **One-time PIN** as a login method (no Cloudflare account is then needed to sign in) and set
   the session duration. Copy the Application Audience (AUD) tag.
4. Add these secrets to the production Worker. They never go in the repository.

| Secret                 | Value                                      |
| ---------------------- | ------------------------------------------ |
| `ACCESS_TEAM_DOMAIN`   | `https://<team>.cloudflareaccess.com`      |
| `ACCESS_AUD`           | The application's AUD tag                  |
| `ACCESS_ALLOWED_EMAILS` | Comma-separated, the same as the policy    |

Set each one with `npx wrangler secret put <NAME> --name inkdesk-production`. In the dashboard they are only
saved after pressing **Deploy**; `npx wrangler secret list --name inkdesk-production` shows the saved names.

Any other hostname that serves the Worker needs its own Access protection. The API rejects it anyway unless it
carries a valid token for this application.

## Local development

No Access is needed: with `APP_ENV=local`, requests to `localhost` or `127.0.0.1` are let in. Any other host is
rejected, so test real devices against the deployed app. Do not run the dev server with `--host`: the check trusts the
request's host name. `npm run preview` uses the production configuration,
so its API answers 503.

## Sessions and recovery

- The app checks the session when it opens and every time it returns to the front.
- **Iniciar sesión** opens `/api/login`; **Cerrar sesión** opens `/cdn-cgi/access/logout`, which revokes the session.
- To recover access, the owner of the Cloudflare account changes the allowed emails in the Access policy and in
  `ACCESS_ALLOWED_EMAILS`. Nobody can register from the app.

## Device test

Run on the installed app, on a real iPhone and a real iPad. Use fictitious data only.

| Check                                                                          | iPhone | iPad |
| ------------------------------------------------------------------------------ | ------ | ---- |
| Install to the home screen and open it                                         |        |      |
| Sign in with the authorized account and return to the installed app            |        |      |
| Close and reopen the app: still signed in                                      |        |      |
| Sign out, reopen: it asks to sign in                                           |        |      |
| Short session (for example 15 minutes), return after it expires: asks sign-in  |        |      |
| An unauthorized email cannot get in                                            |        |      |
| `curl -i https://<app>/api/health` without a session returns no data           |        |      |

The sign-in flow inside an installed iOS app is not verified yet. If it fails, DT05 names the fallback:
Better Auth with Google sign-in, which needs the owner's approval first.

## Usage against the free plan

After a week of testing, record Access users, Worker requests per day and CPU time per request, each next to
the limit shown in the dashboard. If anything does not fit, stop dependent work and present alternatives with
their cost.
