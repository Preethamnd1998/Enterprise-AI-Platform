# Content authoring guide

## Contents

- Where facts come from
- Basic help
- Full help, section by section
- Copy style
- Scope: page, section, field
- Maintenance
- Do not

## Where facts come from

In this order. Never invent a business rule; if you cannot confirm it, leave it out and list it as an
open question in the MR.

1. The screen's code: form controls and validators (required, min, max, pattern), enable and disable
   conditions, `*ngIf` on buttons, permission and role checks, status enums and their colours, error
   and toast messages, keyboard handlers.
2. The backend the screen calls: validation and business exceptions (they become Troubleshooting rows).
3. The Redmine story, BRD or plan of the feature.
4. The user or the module owner.

## Basic help

- `summary`: one sentence, starts with a verb or "Use this screen to …". At most 25 words.
- `keySteps`: up to 3 steps for the main task, in order.
- `keyRules`: up to 3 rules that users most often break or ask about.
- Everything in basic help is also in full help.

## Full help, section by section

| Section | Field | Write |
|---|---|---|
| Overview (required) | `overview` | 2–4 sentences: what the screen does, who uses it, what it changes downstream |
| Before you start | `prerequisites` | Roles or permissions, settings or masters that must exist, prior steps |
| How to | `tasks` | One task per user goal ("Place a diet order", "Cancel an order"); numbered steps, one action each |
| Fields | `fields` | Name as on screen, meaning, `isRequired`, format, example. Only fields that need words |
| Business rules | `rules` | What the system enforces: limits, dependencies, locks, time windows |
| Statuses and colours | `statuses` | Each status label, what it means, its tone (matches the screen's colour) |
| Actions and buttons | `actions` | Each button or menu action and its effect, including irreversible ones |
| Keyboard shortcuts | `shortcuts` | Keys as text (`Ctrl + S`) and what they do |
| Examples | `examples` | Short real-life scenarios with sample values (no patient data) |
| Troubleshooting | `troubleshooting` | The exact error or symptom, its cause, the fix the user can do |
| Important notes | `notes` | Clinical or financial cautions, data that cannot be undone |
| FAQs | `faqs` | Real questions (from tickets, support, users), answer in 1–3 sentences |
| Related screens | `related` | Screens used before or after this one, with a route when the user can open it |
| Images and videos | `media` | Annotated screenshot or short clip; `alt` text says what it shows |
| What's new | `whatsNew` | Version and change, only for changes that alter how users work; keep the last 3 |

## Copy style

- Second person, present tense, active voice: "Select the ward", not "The ward should be selected".
- Use the label text exactly as the screen shows it, in bold-free plain text.
- One idea per sentence; at most 20 words per step.
- Units, time zone and formats in full: "Date of birth (DD/MM/YYYY)", "Amount in INR".
- Clinical terms as the users say them; expand an abbreviation the first time.
- No marketing words, no "simply", "just", "easy".

## Scope: page, section, field

- Page topic (`page`): the whole screen. Required.
- Section topic: only what is in that section; the page topic links to it in Overview or How to.
- Field tip: one sentence, the same text as the field's row in Fields. Use it only when the label alone
  can be misread (codes, units, dependencies, irreversible choices).

## Maintenance

- A change to a validator, permission, status, button or message updates the help in the same MR.
- The spec checks that each topic has a summary and an overview and that no `TODO` is left.

## Do not

- Do not copy the help text into the HTML template.
- Do not describe a rule that the code does not enforce.
- Do not put patient, customer or environment data in examples or images.
- Do not add a section only to fill it; empty sections stay empty and are hidden.
