---
name: contextual-help
description: "Adds, corrects or reviews contextual help on a Lifetrenz Angular/PrimeNG screen: a '?' that opens basic help in a quick popover and full help in a wide, searchable side panel, scoped to the page, a section or a field, with a typed content model for every kind of information (steps, fields, rules, statuses, shortcuts, troubleshooting, FAQs, related screens, media). Use when building a new screen, correcting a screen's UI, adding a help or info button, or migrating the old 50rem help dialog."
---

# Contextual help

Every screen tells the user what it is for and how to use it, without leaving the screen. Help has two
depths and three scopes.

| Depth | Opens in | Holds | Read time |
|---|---|---|---|
| **Basic** | Popover anchored to the "?" (`p-overlayPanel`, 24rem) | One-sentence summary, up to 3 key steps, up to 3 key rules, "Open full help" | 10 seconds |
| **Full** | Right side panel (`p-sidebar`, not modal, 36rem, expand to 64rem, full width on small screens) | Search, contents chips, and all sections that have content (catalogue below) | As long as needed |

| Scope | Trigger | Opens |
|---|---|---|
| **Page** | "?" at the right end of the page or card header | Basic; full from its link |
| **Section** (tab, panel, step, grid) | Small "?" in the section header | Basic of the section; full panel scrolled to the section topic |
| **Field** | `pi pi-info-circle` after the label, `pTooltip` | One sentence. Only for fields whose meaning or format is not obvious |

## When it is required

- **Every new screen**: page help with basic and full content, in the same MR.
- **Every UI correction** of a screen: if the screen has no help, add page help; if it has the old
  50rem dialog, migrate it (see [placement-guide.md](references/placement-guide.md#migrating-the-old-dialog)).
- **Complex sections** (tabs, a form with more than 8 fields, a multi-step flow, a grid with row
  actions): section help too.
- A screen change that changes behaviour updates the help content in the same MR.

If a fact for full help cannot be confirmed, ship basic help plus the full sections you can confirm,
and list the open questions in the MR description. Never invent a rule.

## Workflow

```
- [ ] 1. Scope: the screen, its sections, its non-obvious fields. Open the host component and template only.
- [ ] 2. Facts: from the code (fields, validators, enable/disable rules, permissions, statuses,
         error messages), the Redmine story or plan, and the user. See references/content-authoring-guide.md.
- [ ] 3. Generate the files from templates/ into <feature-folder>/<prefix>-help/ (placeholders below).
- [ ] 4. Write <prefix>-help-content.ts: one topic for the page, one per complex section.
- [ ] 5. Wire into the host (templates/host-integration.md.tpl): page "?", section "?", field tips.
- [ ] 6. Verify with references/qa-checklist.md; run only the new help spec and the touched module.
```

| Read | When |
|---|---|
| [references/design-spec.md](references/design-spec.md) | Layout, sizes, tokens, behaviour, accessibility |
| [references/content-authoring-guide.md](references/content-authoring-guide.md) | Section catalogue, fact sources, copy rules |
| [references/placement-guide.md](references/placement-guide.md) | Where each trigger goes per screen shape; migrating the old dialog |
| [references/qa-checklist.md](references/qa-checklist.md) | Before the MR |

## Placeholders

| Placeholder | Example | Rule |
|---|---|---|
| `__PREFIX__` | `diet-order` | kebab feature key, unique in the app |
| `__Pascal__` | `DietOrder` | PascalCase of the prefix |
| `__PREFIX_UPPER__` | `DIET_ORDER` | UPPER_SNAKE of the prefix |
| `__SELECTOR__` | `app-diet-order-help` | the app's selector prefix + `-<prefix>-help` |
| `__SCREEN__` | `Diet Orders` | human screen name |
| `__KEYS__` | `'page' \| 'orders' \| 'history'` | union of topic keys; `'page'` always exists |

## Section catalogue (full help)

Fixed order; a section shows only when it has content. **Overview** is required.

Overview · Before you start (roles, permissions, set-up) · How to (one or more tasks with steps) ·
Fields (name, meaning, required, format, example) · Business rules · Statuses and colours ·
Actions and buttons · Keyboard shortcuts · Examples · Troubleshooting (problem, cause, fix) ·
Important notes · FAQs · Related screens · Images and videos · What's new.

## Hard rules

- Content is data in `<prefix>-help-content.ts`, typed by the `HelpTopic` interface. No help text in
  the HTML template.
- No API calls and no state other than open/closed, expanded and the search text. Help works offline
  and never blocks the screen (the side panel is not modal).
- Look from core-ui-lib tokens only (`--lt-*`), sizes in rem. No new hex colours, gradients or fonts.
- Static copy: no patient data, no customer or tenant names, no environment values.
- Each rule in help is a rule that the code enforces or the story states.
- One help component per screen; sections use the same component with another `topicKey`.
- `::ng-deep` only inside the one `:host ::ng-deep .<prefix>-help-*` block (overlay and sidebar are
  appended to the body).
- Imports: `CommonModule, FormsModule, ButtonModule, OverlayPanelModule, SidebarModule, AccordionModule,
  InputTextModule, TooltipModule`.
- Code style: the `clean-coding-standards` skill (Angular reference).

## Output to the user

Files created, host edits (file and lines), topic keys and the source of each rule, sections left
empty and why, open questions, checklist items run.

## Related

- `clean-coding-standards` (Angular), the repo's UI style skill (lths-sandbox `fdm-ui-style`).
- Standards: `shared/standards/frontend/component.md`, `shared/standards/frontend/custom-components.md`.
- `testing-fixes` for the test pass.
