# InkDesk style guide

Design line: **ink and gold**, taken from the Leptattoo Studio logo. Read this before adding or changing a screen.
The values live in [src/web/styles.css](src/web/styles.css).

## Principles

- Paper and ink: a cream page with white windows on top (light theme) and strong text, so the studio's drawings stand out.
- Flat: thin borders, no shadows or gradients.
- Phone and tablet come first; the computer layout follows.

## Color

Use the variables for theme colors, not raw values. Each theme gives them its own value.

| Variable    | Light     | Dark      | Use                                |
| ----------- | --------- | --------- | ---------------------------------- |
| `--bg`      | `#faf6ea` | `#121210` | Page                               |
| `--surface` | `#ffffff` | `#121210` | Windows, fields, buttons, dialogs  |
| `--ink`     | `#0b0b09` | `#f4f0ea` | Text, outlined buttons             |
| `--muted`   | `#55524a` | `#b3aea3` | Secondary text                     |
| `--line`    | `#b9b5aa` | `#66635a` | Borders of cards and controls      |
| `--nav`     | `#0b0b09` | `#232320` | Navigation bar, with white text    |
| `--gold`    | `#eac012` | `#eac012` | Primary action and current section |

- Gold marks only the primary action, the current section and the selected option.
- Text on gold is always `--black`. Never use gold as text on a light ground (contrast 1.7:1).
- Text must pass WCAG AA in both themes.

## Themes

- The app follows the device unless Settings forces Light or Dark ([src/web/theme.ts](src/web/theme.ts)).
- The dark values appear twice in the stylesheet: under `prefers-color-scheme: dark` and under
  `[data-theme='dark']`. Change both.
- A new color needs a variable with a light and a dark value.
- The logo keeps its own colors and sits on a white disc in the dark theme.

## Type

- Headings (`h1`, `h2`): Quicksand 300, bundled with the app.
- Text and data: the system font.
- Script lettering appears only inside the logo.

## Shapes and components

| Element          | Rule                                                        |
| ---------------- | ----------------------------------------------------------- |
| Buttons, selects | Pill shape, at least 2.75rem high                           |
| Primary action   | `.button.primary`; one per screen                           |
| Secondary action | `.button`, outlined                                         |
| Window           | Screen content sits in `.card`, never loose on the page     |
| Grouped content  | `.card`, 1.25rem radius, with an `h2` title (or a `legend`) |
| Form control     | `label.field`: the label above the control                  |
| Text field       | Full width, pill shape; a text area has a 1.25rem radius    |
| Form             | `.form`: one column, narrow                                 |
| List of records  | `.rows`: one bordered link per record, name over detail     |
| Navigation entry | 24x24 stroke icon (`aria-hidden`) plus a short label        |

## Layouts

| Layout   | Condition                                   | Navigation                        |
| -------- | ------------------------------------------- | --------------------------------- |
| Phone    | Narrower than 40rem                         | Bottom bar, icon over label       |
| Tablet   | 40rem or wider, not a computer              | Narrow side rail, icon over label |
| Computer | 64rem or wider, with a mouse (fine pointer) | Wide side bar, icon beside label  |

Respect the safe area insets and check that nothing scrolls sideways at 390px.

## New screen checklist

- Looks right in the three layouts and in both themes.
- Uses the variables and the components above.
- Controls have a visible label and work with the keyboard.
- Interface copy is in Spanish.
