# Pilot (issue #15, APP-13)

Status: **accepted** (owner, 2026-12-30). InkDesk is the primary agenda and holds real data. Decisions and checks
still marked Pending below were not recorded.

This repository is public: never write client names, phones, images or calendar exports here.

## Before real data

1. Record every decision below.
2. Set up sign-in as the artist asked (Google, one-month session; see [validation.md](validation.md)) or record that
   the pilot starts without it.
3. Pass the [critical checks](#critical-checks).
4. Check the assumed calendar format against a real export ([calendar-import.md](calendar-import.md)): open the
   preview and leave without tapping **Importar**.

## Decisions

A proposal is not a decision. Fill the last column with the answer and its date.

| Topic | Proposal | Decision |
| --- | --- | --- |
| Final name | InkDesk | Pending |
| Ownership, provider accounts and billing | The studio owner holds the accounts and billing; the developer has separate access for maintenance | Pending |
| Domain | Keep the current `workers.dev` address. Changing it later means installing the app and signing in again | Pending |
| Storage and billing limits | Keep the app limits (20 MB per file, 8000 MB in total), review usage monthly, investigate at 70% and add a budget alert, which does not stop charges | Pending |
| Client data | Only name, phone, tattoo notes and images; no health information; database and files in the EU jurisdiction, which alone does not meet every obligation; the studio owner checks the rest | Pending |
| Deletion requests | The app deletes an appointment, or a client with everything of theirs, for good. Copies in earlier export packages stay until those are deleted, and a single image or tattoo is removed by hand by the developer | Pending |
| Support | The artist reports by WhatsApp with device, time, what was tapped and a screenshot without client data; on a blocker, work from Google Calendar until it is fixed | Pending |
| Pilot sample | Two weeks and at least 10 real appointments, with one that has reference images, one moved and one cancelled | Pending |
| Backups until [#14](https://github.com/Cruzadera/ink-desk/issues/14) | Weekly manual export to an encrypted disk, one trial restore before real data, up to one week of loss accepted | **Approved** by the owner, 2026-12-29. Which disk: pending |

## Critical checks

The automated tests run with `npm run check` on the local emulation. They do not replace the checks on the installed
app, on a real iPhone and a real iPad, with fictitious data. Record only what was tried.

| Check | Automated evidence | On the devices | Result |
| --- | --- | --- | --- |
| Authorized access | `src/api/access.test.ts` | The [access device test](access.md#device-test) | Pending |
| Both devices | None | Book on the iPhone and see it on the iPad, and the other way round, in portrait and landscape | Pending |
| Concurrency and double saves | `src/api/appointments/routes.test.ts` | Change one appointment on both devices: the second save is refused. Tap save twice: one appointment | Pending |
| Same-start warnings | `src/api/appointments/routes.test.ts` | Book, move and recover onto a taken start: it warns and lets you save. A cancelled one does not warn | Pending |
| Time changes | `src/shared/appointments.test.ts`, `src/api/appointments/routes.test.ts` | Book 12:00 before and after 2027-03-28: both devices show 12:00 | Pending |
| Uploads | `src/api/images/routes.test.ts`, `src/web/images/` | The [image device test](images.md#device-test) | Pending |
| Offline behavior | `src/web/pwa/views.test.tsx` | In airplane mode the app says so and never confirms a save | Pending |
| Updates | `src/web/pwa/` | Deploy a new version, tap **Actualizar**: nothing is lost | Pending |
| Restore | `scripts/portability.test.ts` | Export production, restore it into a clean local clone ([portability.md](portability.md)), note the time it took and delete both copies | Pending |

Also record the usage against the free plan that [access.md](access.md#usage-against-the-free-plan) and
[images.md](images.md#usage-against-the-free-plan) ask for.

## Google Calendar during the pilot

InkDesk is the agenda; Google Calendar is a copy of it, kept by hand. Nothing synchronizes.

- Book in InkDesk first. The same day, copy every new, moved or cancelled appointment to Google Calendar.
- If InkDesk is unavailable, note the appointment in Google Calendar and enter it in InkDesk the same day it returns.
- Once a week, compare the next two weeks in both, correct the copy and log any difference as an incident. Then
  [export production](portability.md#export): `npm run export -- exports/YYYY-MM-DD --env production --remote`, and
  move the package to the encrypted disk.
- The copy stops only when the primary-agenda date has arrived **and** automated backups
  ([#14](https://github.com/Cruzadera/ink-desk/issues/14)) are in place.
- If the pilot is rejected, copy what is only in InkDesk to Google Calendar and go back to it.

## Incidents

| Class | Meaning |
| --- | --- |
| Blocker | Data lost or wrong, access by someone else, or the artist cannot book or see the day's appointments |
| Major | The task is completed only with a workaround |
| Minor | Looks, wording or preference |

| Date | Device | What happened | Class | Resolution |
| --- | --- | --- | --- | --- |

## Continuity criterion

Proposed, pending the artist's agreement. The pilot is accepted when:

- the pilot sample is completed;
- no blocker is open, and the artist accepts the workaround of every open major incident;
- no appointment was lost or shown at the wrong time;
- the artist prepared sessions from the appointment and its images, without searching WhatsApp;
- the artist says InkDesk will be their daily agenda.

Otherwise the pilot is extended or rejected.

## Outcome

| Record | Value |
| --- | --- |
| Pilot dates | Not recorded |
| Artist feedback | Accepts InkDesk (reported by the owner, 2026-12-30) |
| Continuity decision | Accepted, 2026-12-30 |
| Date InkDesk becomes the primary agenda | 2026-12-30 |
