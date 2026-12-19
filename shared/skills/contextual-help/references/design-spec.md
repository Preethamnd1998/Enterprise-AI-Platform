# Design spec

## Contents

- Why this pattern
- Sizes and layout
- Tokens
- Behaviour
- Accessibility

## Why this pattern

Current help systems use progressive disclosure: a short answer next to the control, and the full
answer in a panel that stays open beside the work (Salesforce "Help for this page", the Atlassian help
panel, Microsoft Fluent teaching popovers, Pendo and WalkMe resource centres). The old Lifetrenz dialog
was a 50rem modal: it covered the screen that it explained and had one fixed set of 7 sections. This
pattern replaces it.

## Sizes and layout

| Part | Size | Notes |
|---|---|---|
| Page trigger | PrimeNG rounded text button, `pi pi-question-circle` | Last item in the page or card header |
| Section trigger | Same, `size="small"` (`isCompact`) | In the tab, panel or step header |
| Field tip | `pi pi-info-circle`, `--lt-font-label` | After the label text |
| Basic popover | `min(24rem, 100vw - 2rem)` wide | Anchored to the trigger; closes on outside click and Esc |
| Full panel | `min(36rem, 100vw)`; wide mode `min(64rem, 100vw)` | Right side, not modal, page stays usable and scrollable |
| Full panel on a screen under 36rem | 100vw | Comes from the `min()` |
| Section card | padding `0.875rem 1rem`, gap `0.75rem` | One per section that has content |
| Media grid | columns `minmax(14rem, 1fr)` | Wide mode shows more columns |

Full panel layout, top to bottom: header (eyebrow "Help for this page" or "Help for this section",
title, widen/narrow button, close), sticky tools (search, contents chips), section cards in catalogue
order.

## Tokens

All colours and radii come from core-ui-lib `styles/lt-tokens.css`; dark mode follows by itself.

| Use | Token |
|---|---|
| Trigger and section icons | `--lt-primary` |
| Panel surface / header | `--lt-surface` / `--lt-head-bg`, `--lt-head-text` |
| Text / secondary text | `--lt-ink` / `--lt-ink-muted` |
| Borders / table rows | `--lt-border` / `--lt-border-row` |
| Contents chips | `--lt-primary-soft`, `--lt-primary-border`, `--lt-primary-strong`, `--lt-radius-pill` |
| Business rules card, basic key rules | `--lt-warn-soft`, `--lt-warn-border`, `--lt-warn-icon` |
| Important notes card | `--lt-danger-soft`, `--lt-danger-border` |
| Status tones | `info` primary, `success`, `warn`, `danger`, `neutral` soft + text tokens |
| Font sizes | `--lt-font-title` (panel title), `--lt-font-name` (card titles), `--lt-font-body`, `--lt-font-label`, `--lt-font-head` |
| Radii / shadow | `--lt-radius-card`, `--lt-radius-control`, `--lt-shadow-menu` |

No hex colours, no gradients, no px sizes (borders of `1px` are the one exception).

## Behaviour

- Click "?" → basic popover. "Open full help" closes the popover and opens the full panel.
- The full panel is not modal: the user can read the steps and work on the screen at the same time.
- Widen/narrow button switches 36rem ↔ 64rem; the choice lasts until the panel is closed.
- Search filters the sections by their text; the contents chips follow the filter; an empty result says
  so. Clearing the search shows all sections again.
- A contents chip scrolls its section into view (smooth, `scroll-margin-top` keeps it under the sticky tools).
- Section help opens the topic of that section; its full panel shows that topic.
- Help never calls an API, never changes the screen state and never blocks the screen.

## Accessibility

- Trigger `aria-label="Help for <title>"`; field tip has `tabindex="0"` and an `aria-label` with the tip text.
- Popover and panel close with Esc and give focus back to the trigger (PrimeNG default).
- Headings in order: panel title `h2`, section titles `h3`, task titles `h4`.
- Tables have `th scope="col"`; images have `alt`; videos have `controls` and an `aria-label`.
- Status chips show their label as text; colour is never the only signal.
- Contents chips are `<button>` elements with a visible focus ring (`--lt-focus`).
