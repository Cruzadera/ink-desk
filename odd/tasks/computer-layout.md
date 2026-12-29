# Computer layout (issue #49)

Branch `feature/49-inkdesk-design-a-real-computer-layout`. Delivery `ask-on-risk`. Tests: `npm run check` (vitest).
Status: implemented and verified; delivery authorized (L7).

## Specs

Quoted from issue #49. "Computer" is the existing layout: 64rem or wider with a fine pointer.

- S1. "At 1366, 1920 and 2560 pixels wide, every screen uses the window in a balanced way, without large unused areas or stretched text and controls."
- S2. "The approved proposal is what every screen in scope shows." Scope: "agenda (day, week, month and open appointment), clients and client record, tattoo record, forms, earnings, settings and calendar import."
- S3. "Phone and tablet layouts look the same as before."
- S4. "Both themes work, and nothing scrolls sideways."
- S5. "Implement it and update the layouts section of `STYLE_GUIDE.md`." The guide also says "Phone and tablet come first; the computer layout follows."
- S6. Out: "the phone and tablet layouts, new features, and changes to the colors or typeface." The owner widened the scope with S7 only (L4).
- S7. "Los ingresos demasiado grande los numeros dejalo mas pequeños y estaria bien meter alguna grafica anual o algo asi". Assumption: the chart shows completed appointments per month of a year, on the computer layout only.
- S8. "el scroll ponlo solo en el listado de clientes y no siempre visible". Assumption: the client list scrolls on its own and shows its bar only while in use; the window still scrolls when the open record does not fit.

## Approved proposal

Page shown to the owner: https://claude.ai/artifact/13NF7wUCqobhLxuaDECvhR

- Content takes the whole width; root font grows `clamp(100%, 0.5rem + 0.4vw, 118.75%)`.
- Day and open appointment: list | data and notes | designs from about 100rem; two columns below.
- Week: columns down to the bottom, each session with its image. Month: fills the window height.
- Clients without one open: image gallery. Client record: list | tattoos | appointments from about 100rem.
- Tattoo record: final design | references and sketches | data and notes from about 100rem.
- Forms (client, tattoo, appointment; new and edit): open beside their list, fields in two columns.
  Alternative offered: separate centred screen in two columns.
- Earnings: totals at the current size; week and month stacked, a yearly bar chart by month (ink bars, earlier years) beside them.
- Settings: two by two. Import preview: entries in columns.
- Known limit: settings and the first import step keep free space below (little content).

## Tasks

Route: all inline (shared stylesheet, sources already read). Forecast about 700 authored lines.
Risk: items 3 (shared screen containers) and 6 (no test catches a layout regression): one independent verifier at the end.

- [x] T1 (S7) Yearly earnings: API `period=year`, chart card on the computer, tests. inline. Commit 3aab769; RED then GREEN.
- [x] T2 (S1, S3, S4) Computer layout of agenda, clients, records, earnings, settings and import. inline. Commit dacefa3.
- [x] T3 (S2) Forms beside their list. inline. Commit 3c07594; RED then GREEN (screens.test.tsx).
- [x] T4 (S5) Style guide, browser checks at every width, verifier. inline. Verifier blockers fixed in cafb1ca.
- [x] T5 (S8) Client list with its own scroll. inline. Commit 3fd9ceb.

## Log

- L1 (2026-12-29): "/issue-dev 49 Develop this issue with Organic Driven Development (ODD). The owner authorized local implementation of this issue by launching it."
- L2 (2026-12-29): "La propuesta hazmela en un artifact porfa"
- L3 (2026-12-29): "Los ingresos demasiado grande los numeros dejalo mas pequeños y estaria bien meter alguna grafica anual o algo asi"
- L4 (2026-12-29): "amplia el scope no hay problema"
- 2026-12-29: reviewed every screen at 1366, 1920 and 2560 on a local server with fictitious data. Waste found: narrow single columns (forms, settings, earnings, import), capped agenda and clients, week and month ending mid-window, empty "choose a client" panel.
- 2026-12-29: the proposal captures come from a stylesheet and DOM moves injected in the browser, not from repository code. Import preview with a loaded file was not prototyped.
- L5 (2026-12-29): "todo lo demas esta bien de la propuesta"
- 2026-12-29: taken as approval of the whole proposal, with forms beside their list and the chart on the computer only, as asked in the previous message.
- 2026-12-29: checks before the scroll change: `npm run check` passed. Browser at 1366, 1920 and 2560: no sideways scroll; editing and creating a client, booking and editing an appointment, the way back of a form, the previous year and the import preview with `docs/examples/calendar.ics` worked; dark theme looked right.
- L6 (2026-12-29): "el scroll ponlo solo en el listado de clientes y no siempre visible"
- 2026-12-29: no unit test for the scroll (CSS only); measured in the browser: the window does not scroll on the client list, the list scrolls, the bar colour is transparent until hovered or focused. Phone and tablet captures against 7bc0ca6 with the same data: 48 of 48 equal (3% colour tolerance).
- 2026-12-29: independent verifier on 7bc0ca6..3fd9ceb (and the log commit): three blockers. The month hid appointments on short windows; the client gallery showed no keyboard focus; form fields were cut off at 1024 to 1100 pixels. S3 to S6 met.
- 2026-12-29: fixed in cafb1ca, with two minor findings: the list bar stayed after a click, and two chart amounts overlapped (RED then GREEN). Writer recheck in the browser: no hidden appointment from 1024x768 to 2560x1440 (the page scrolls when the weeks do not fit), one form column below about 1180 pixels, focus ring inside the card. `npm run check` passed, 352 tests. The verifier did not run again.
- 2026-12-29: minor findings left as they are: earnings totals grow with the root font at 2560 (38.8px, as approved); an empty day stretches its week strip; forms leave room on the right at 2560 (capped at 56rem); after an edit conflict the day list keeps the old time until the form closes; editing a tattoo marks no client; leaving a booking form through its day list drops what was typed; the last client opened by link is below the fold of the list.
- L7 (2026-12-29): "Push, PR y merge"
- 2026-12-29: main had moved (issues #47 and #48). Merged it in; kept its title-row way back, deletion and phone validation inside this layout. One crossing fixed: in the two-column client form the phone error now stays under the phone.
- 2026-12-29: after the merge, against the new main with the same data: phone and tablet 50 of 51 captures equal (3% colour tolerance); the other differs in a 1px anti-aliased column with identical element widths. Computer at 1366, 1920 and 2560 without sideways scroll; deleting an appointment and a client from the computer layout updated the lists.

