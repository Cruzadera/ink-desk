# Scenario and navigation validation (APP-01)

Status: **questions answered, scenarios and sketches not validated**. The owner relayed the answers on 2026-12-27.
The session on the sketches has not happened.

Owner decision (2026-12-27): build the MVP on these sketches without waiting for the session, and change what the
artist asks for afterwards. This does not mark any scenario or sketch as validated.

Sketches and the Spanish session script are in a
[private canvas](https://claude.ai/artifact/XWhoVVniCpbZkQFoj18XTg) that only its owner can open.
All names, phones and appointments in them are invented.

## Scenarios

| # | Scenario | Path through the sketches | Validated |
|---|---|---|---|
| 1 | A new client asks for a small tattoo and gets an appointment | Agenda → New appointment (client, tattoo, date) → Agenda | Pending |
| 2 | A returning client wants another tattoo | Agenda → Find client → Client record (notes, past work) → New tattoo | Pending |
| 3 | A tattoo with several sessions: prepare the next one, then move it a week | Agenda → Appointment → Project (references, agreement, sessions) → Change date | Pending |

## Sketch coverage

| Device | Portrait | Landscape |
|---|---|---|
| iPhone | Agenda, new appointment, client, project, appointment | Missing |
| iPad | Missing | Week with appointment detail |

The client search screen of scenario 2 is not drawn: the sketch goes straight to the client record.

## Minimum data per booking

Fields as drawn in the sketches, with what the artist requires to book.

| Record | Fields in the sketches | Status |
|---|---|---|
| Client | Name, phone, notes | Name required; phone (since #53) and notes optional |
| Tattoo | Idea, body placement, size, reference images, agreed details | All optional |
| Appointment | Date, start time, duration, status (pending, confirmed, done), notes for the day | Date, start time and duration required; the rest optional |

## Open questions

| Question | Affects | Answer |
|---|---|---|
| Will this agenda replace Google Calendar as the primary one? | Leaving calendar integration out | Yes, it would be the primary one. Requested: a one-off import of the appointments already in Google Calendar (not yet in scope) |
| How is Google Calendar used today? | Migration and the pilot | Each appointment holds name, phone and tattoo description. No photos possible: the final design agreed with the client stays in the WhatsApp chat |
| Is offline viewing or editing needed? | R13; if essential, revisit before implementing | Not for now: internet at home and a mobile data plan |
| What data is required to book? | Forms of APP-06 to APP-10 | Name, phone, date, start time and duration; everything else is optional |
| How long does a typical session last? | Default duration | About 30 minutes for a small tattoo; about 3 hours for a large one or an intense session |
| Which sketch formats and sizes are exported, and are originals kept? | Conversion, limits, storage | Image formats (JPG, PNG and similar). Design app, sizes and whether originals are kept: pending confirmation |
| Is an emailed one-time code a comfortable way to sign in? | DT05 ([access](access.md)) | No. Preferred: sign in with Google (still through Cloudflare Access, so DT05 stands) and a one-month session. Not configured yet |

## Running the session

About 30 minutes on the artist's iPhone and, if possible, iPad, following the script in the canvas. Record any
answer here, mark each scenario as validated or changed, and leave anything unclear as pending.
