# Placement guide

## Where each trigger goes

| Screen shape | Page "?" | Section "?" | Field tips |
|---|---|---|---|
| Card screen (form or list in one `p-card`) | Right end of the card header, after the header actions | Not needed unless a panel inside is complex | Non-obvious fields |
| Tabbed screen | Page header | In each tab header (`pTemplate="header"`), topic key = tab key | Non-obvious fields |
| Stepper or wizard | Page header | In each step title | Non-obvious fields |
| List or grid with a global filter | Page header, after the filter and export actions | Grid toolbar when rows have actions or statuses | Filter fields whose meaning is not obvious |
| Dialog that is a screen of its own (large form) | Dialog header, left of the close icon | — | Non-obvious fields |
| Dashboard | Page header | Each widget header when its numbers need a definition | — |
| Small confirm or alert dialog | No help | — | — |

Rules:

- One help component per screen, in the screen's own folder (`<feature-folder>/<prefix>-help/`).
  Section triggers are more instances of the same component with another `topicKey`.
- In a shell app, the help files live with the module code (`src/app/<module>/…`). Do not put
  screen help in core-ui-lib.
- Keep cross-module import rules: a module does not import another module's help; it has its own.
- Do not put the trigger inside a scroll area; it must stay visible.

## Migrating the old dialog

Screens built with the old pattern have a `<prefix>-help` component with a 50rem `p-dialog`, a
gradient header and 7 sections (reference: settings shell, `src/app/settings/module/clinical-component-config/ccc-help/`).
Migrate one when you correct that screen's UI:

1. Regenerate the component, HTML, SCSS and spec from `templates/`; keep the prefix and selector.
2. Change the content file to `HelpTopic`. Map old keys per topic:

| Old `HelpSection` | New `HelpTopic` |
|---|---|
| `title` | `title` |
| `about` | `full.overview`; first sentence → `basic.summary` |
| `howTo` | `full.tasks[0].steps`; first 3 → `basic.keySteps` |
| `fields` | `full.fields` (`name`, `description`) |
| `rules` | `full.rules`; the top 1–3 → `basic.keyRules` |
| `examples` | `full.examples` |
| `notes` | `full.notes` |
| `faqs` (`q`, `a`) | `full.faqs` (`name`, `description`) |

3. Rename the host input from `activeTab` to `topicKey`; the tab → key mapping stays.
4. Add what the old dialog could not hold (statuses, troubleshooting, related screens) when the facts
   are known.
