# InkDesk style guide

Design line: **ink and gold**, taken from the Leptattoo Studio logo, with the designs first. Read this before adding or changing a screen.
The values live in [src/web/styles.css](src/web/styles.css).

## Principles

- The tattoo designs lead: clients and tattoos are recognised by their image.
- Cream page with white windows, without borders. Lists are divided by a thin line.
- One gold action per screen; the rest are discreet.
- Flat: no shadows or gradients.
- Phone and tablet come first. The computer has its own layout, not a widened tablet one.

## Color

Use the variables for theme colors, not raw values. Each theme gives them its own value.

| Variable     | Light     | Dark      | Use                                |
| ------------ | --------- | --------- | ---------------------------------- |
| `--bg`       | `#faf6ea` | `#121210` | Page, image placeholders           |
| `--surface`  | `#ffffff` | `#1d1d1a` | Windows, controls, dialogs         |
| `--ink`      | `#0b0b09` | `#f4f0ea` | Text                               |
| `--muted`    | `#625e54` | `#b3aea3` | Secondary text                     |
| `--line`     | `#ece5d3` | `#34332d` | Dividers inside a window           |
| `--control`  | `#8c8675` | `#7d796e` | Borders of controls                |
| `--selected` | `#fbf3d3` | `#35301b` | The record open beside its list    |
| `--nav`      | `#0b0b09` | `#1d1d1a` | Navigation bar, with light text    |
| `--gold`     | `#eac012` | `#eac012` | Primary action and current section |

- Gold marks only the primary action, the current section, the day shown in the agenda and the
  final design. A selected option is marked in ink.
- Text on gold is always `--black`. Never use gold as text on a light ground (contrast 1.7:1).
- Text must pass WCAG AA in both themes.

## Themes

- The app follows the device unless Settings forces Light or Dark ([src/web/theme.ts](src/web/theme.ts)).
- The dark values appear twice in the stylesheet: under `prefers-color-scheme: dark` and under
  `[data-theme='dark']`. Change both.
- A new color needs a variable with a light and a dark value.
- The dark theme keeps the same structure: windows lighter than the page.
- The logo keeps its own colors and sits on a white disc on dark grounds.

## Type

- One typeface, Outfit, bundled with the app: 400 for text, 500 for titles and names, 600 for
  the primary action and the current section.
- Script lettering appears only inside the logo.

## Shapes and components

| Element          | Rule                                                                                                             |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- |
| Buttons, selects | Soft corners (0.75rem), at least 2.875rem high                                                                   |
| Primary action   | `.button.primary`; one per screen                                                                                |
| Secondary action | `.button`, thin border                                                                                           |
| Rare actions     | Inside a `details.menu`, in `.menu-items` (for example, archiving)                                               |
| Deleting         | `ConfirmDelete` ([src/web/ui/ConfirmDelete.tsx](src/web/ui/ConfirmDelete.tsx)): says what is removed, never gold |
| App notice       | `.notice`, above the screen: no connection, new version                                                          |
| Window           | `.card`, 1.125rem radius, no border; `.card.flush` when it is a list                                             |
| Screen title     | `.page-head`: title, then its actions                                                                            |
| Way back         | `.title-row`: an arrow on the title's line (`BackTitle` or `BackLink`)                                           |
| Form control     | `label.field`: the label above the control                                                                       |
| Form             | `.form`: one column, narrow; two columns beside its list on a computer                                           |
| List of records  | `.rows`: image, name over detail, thin line between rows                                                         |
| Grid of tattoos  | `.tiles`: square image, name and status                                                                          |
| Record image     | `Thumb` ([src/web/ui/Thumb.tsx](src/web/ui/Thumb.tsx))                                                           |
| Status           | `.status`: a mark whose shape changes, and its name; never color alone                                           |
| Icon             | `Icon` ([src/web/ui/Icon.tsx](src/web/ui/Icon.tsx)), with a visible label                                        |

## Images

- A tattoo shows its final design, else its newest image. A client shows the image of their
  newest tattoo that has one.
- Without an image: the client's initials, or an image icon. It must still look finished.
- The final design is the largest element of the tattoo record.

## Layouts

| Layout   | Condition                                   | Navigation                            |
| -------- | ------------------------------------------- | ------------------------------------- |
| Phone    | Narrower than 40rem                         | Bottom bar, icon over label           |
| Tablet   | 40rem or wider, not a computer              | Side rail headed by the logo          |
| Computer | 64rem or wider, with a mouse (fine pointer) | Side bar headed by the logo, labelled |

- The navigation has Agenda, Clientes, Ingresos and Ajustes.
- Ingresos shows the week and the month, each with its own arrows to earlier ones; side by side
  when they fit. It has no gold action.
- The logo heads the navigation on a tablet and a computer, and the main screen on a phone.
- The agenda shows a week strip and the appointments of one day. From 46rem wide the open
  appointment is beside them; on a phone it is its own screen.
- A cancelled appointment is struck through and named, and is not counted.
- An open appointment offers its session notes and photos, then what prepares it. Rare actions
  (cancelling, deleting) sit in its menu.
- A change refused because another device saved first shows what is stored, and keeps what was typed.
- The client record lists every appointment, newest first.
- A tattoo of one session that has its appointment offers no other booking: its record says how
  to add one, and the booking form does not list it.
- An appointment of a tattoo with several sessions shows its number after the tattoo's name
  ("Golondrina · Sesión 2"). The month view names no tattoos.
- The entries of an import that would share a tattoo go together under the choice for them, marked
  with an ink edge. Rows move there when a field is left, not while it is typed in.
- A phone field takes no more digits than a number can have. Its error sits under it, and appears
  on leaving it, on saving, or once no more digits fit, not while the number is being typed.
- The agenda has day, week and month views, switched above their content; the selected one is
  marked in ink. Each moves by its own period.
- The day view shows the open appointment beside the list from 46rem. The week stacks its days,
  and turns into seven columns from 64rem. The month shows dots on a phone (hollow when
  cancelled) and times and names from 46rem; a day opens its day view.
- On a phone the final design fills the top of the tattoo record, and its primary action stays
  above the bottom bar.

### Computer

- Screens take the whole window: no narrow column with empty sides. Check them at 1366, 1920 and
  2560 pixels wide. The base text grows with the window, up to 118.75%.
- What stacks on a smaller screen goes side by side. A third column appears from 100rem: the open
  appointment (day, data, designs), the client record (list, tattoos, appointments) and the tattoo
  record (final design, other images, data).
- The week reaches the bottom of the window and shows each session's image; the month fills it.
- Without an open client, the clients are a gallery of their images. With one, the list stays
  beside the record.
- A client list scrolls on its own, under its search, and shows its bar only while in use. The
  window scrolls only when what is open beside it does not fit.
- A form opens beside its list (clients, or the day of the agenda), with its fields in two columns
  and the longer ones across. Its way back stays, and the list's action gives up the gold.
- Ingresos adds the year: a bar for each month, in ink, beside the week and the month, with arrows
  to earlier years. The largest and the current month show their amount (only the largest when they are
  neighbours); the rest, on pointing or focusing. It is only on the computer.
- Settings are two by two.

Respect the safe area insets and check that nothing scrolls sideways at 390px.

## New screen checklist

- Looks right in the three layouts and in both themes.
- Uses the variables and the components above.
- Looks finished with and without images.
- Controls have a visible label (or an `aria-label`) and work with the keyboard.
- Interface copy is in Spanish.
