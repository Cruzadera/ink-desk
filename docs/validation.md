# Scenario and navigation validation (APP-01)

Status: **material prepared, not validated**. The session with the artist has not happened, so every field,
duration and answer below is pending.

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

Fields as drawn in the sketches. None is confirmed as required, optional or unnecessary.

| Record | Fields in the sketches | Status |
|---|---|---|
| Client | Name, phone, notes | Pending |
| Tattoo | Idea, body placement, size, reference images, agreed details | Pending |
| Appointment | Date, start time, duration, status (pending, confirmed, done), notes for the day | Pending |

## Open questions

| Question | Affects | Answer |
|---|---|---|
| Will this agenda replace Google Calendar as the primary one? | Leaving calendar integration out | Pending |
| How is Google Calendar used today? | Migration and the pilot | Pending |
| Is offline viewing or editing needed? | R13; if essential, revisit before implementing | Pending |
| What data is required to book? | Forms of APP-06 to APP-10 | Pending |
| How long does a typical session last? | Default duration | Pending |
| Which sketch formats and sizes are exported, and are originals kept? | Conversion, limits, storage | Pending |
| Is an emailed one-time code a comfortable way to sign in? | DT05 ([access](access.md)) | Pending |

## Running the session

About 30 minutes on the artist's iPhone and, if possible, iPad, following the script in the canvas. Record each
answer here, mark each scenario as validated or changed, and leave anything unclear as pending.
