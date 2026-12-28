# Day, week and month views (issue #30)

Branch `feature/30-inkdesk-switch-between-day-week-and-mont`. Delivery: one PR (`ask-on-risk`). Tests: `npm test`, full gate `npm run check`.

## Specs

- S1. "Day, week and month views are available on any device: iPhone, iPad, Android and computer browsers, adapting to the screen width." With a switcher between them.
- S2. "Each view moves to the previous and next period and returns to today."
- S3. "The month view shows which days have appointments; opening a day shows them."
- S4. "Appointments are listed by start time, without duration blocks."
- S5. "Cancelled appointments are distinguishable."
- S6. "Weeks start on Monday, and dates are correct across daylight-saving changes (Europe/Madrid)."
- S7. "Both orientations work."

Out: drag and drop, rescheduling (#12), earnings totals (#28), Google Calendar synchronization.
Assumption (not drawn in the sketches): `/` stays the day view; its arrows move by one day.

## Tasks

- [x] T1. Month helpers, routes, switcher and the week and month views (S1-S7). Inline.
- [x] T2. Full check and browser run on phone, tablet and computer (S1-S7).

## Log

- L1 (2026-12-28). "/issue-dev 30"
- L2 (2026-12-28). RED: 13 new tests failed before the code existed. `npm run check` passed with 250 tests.
  Browser with invented data: phone 390px (light and dark, no sideways scroll), tablet 820x1180, 1180x820,
  month to day, appointment detail, 2027-03-28 shows 10:00 in the three views. The autumn change is covered
  by tests only. RDD off. Not tried on a real iPhone, iPad or Android. Risk: none.
  Pending: owner validation, push, PR.
