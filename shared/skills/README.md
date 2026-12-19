# Skills

The canonical home of every platform skill. A skill is a folder with a `SKILL.md` (YAML frontmatter
plus Markdown instructions) and optional `references/`, `templates/` and `scripts/`, in the open
[Agent Skills](https://agentskills.io/specification) format that Claude Code and OpenCode discover
natively. Nothing here is platform-specific, and nothing is registered: dropping in a folder is the
whole contract.

How to write one: [content-authoring-playbook.md](../playbooks/content-authoring-playbook.md).
`npm run content:lint` checks it; the Claude Code hook in `.claude/settings.json` checks it on every edit.

## How skills load

1. At session start Claude reads only each skill's `name` and `description`, so the description must
   say what the skill does and when to use it.
2. When a task matches, Claude reads `SKILL.md`.
3. Files under `references/` and `templates/` are read only when a step in `SKILL.md` points to them.

## How skills ship

| Client | Where it finds them | How they get there |
|---|---|---|
| Claude Code | The `enterprise-ai-platform` plugin's `skills/` (invoked as `enterprise-ai-platform:<name>`) | `npm run plugin:build`, then `npm run plugin:install:claude` or `plugin:update` |
| OpenCode, Cursor | Their plugin packages (same build) | `npm run plugin:install:opencode` / `:cursor` |

The build copies this folder verbatim and rewrites `shared/...` paths in the text to the package's own
bundle, which is why skills link outside their folder only as `shared/...`. Optional features ship their
skills only while enabled (`shared/optional/<id>/skills/`); the Knowledge Graph plugin's skill is in
`shared/plugins/knowledge-graph/skills/`.

## Catalogue

### Workflow (entry points to playbooks)

| Skill | Use it for | Playbook |
|---|---|---|
| `orchestrating-redmine-tasks` | Running one Redmine task with orchestrator, worker and reviewer sessions across repositories | `shared/playbooks/orchestration-playbook.md` |
| `testing-fixes` | Testing a fix before its MR: independent BE/UI layers, sanitized fixture, read-only real-data checks, report | `shared/playbooks/testing-playbook.md` |
| `clean-coding-standards` | How code must look each time code is written or changed: core clean-code rules, comments, one short reference per stack (Java/Spring, PostgreSQL/Mongo, Angular, React) | `shared/standards/` (detail only) |
| `fix-plan` | An evidence-backed, review-gated Fix Plan for a Redmine ticket (lths-mgmt's own `fix-plan` wins there) | none |
| `plan-review` | Reviewing and scoring a plan 0-100 with a fixed rubric; loaded by `/plan-reviewer` | none |
| `menu-icon-design` | Menu icons in the FDM / Settings-gear style: 40x40 SVGs, approved palette, validator script, preview-sheet comparison | none |

### Feature patterns (Lifetrenz-specific, maintained here)

| Skill | Use it for | Knowledge |
|---|---|---|
| `global-filter-pagination` | A filterable, paginated list screen end to end; routes to the two below | `custom-flows/pagination-global-filter/` |
| `global-filter` | The top-bar global filter panel (time chips, dates, saved/default filters) | same |
| `pagination` | The `lt-pagination` footer, `{data, page}` contract, multiple paginators per page | same |
| `audit-logging` | `@Audited` / `@Auditable` / Kafka audit trail, old/new values, timezone display, history UI | none |
| `notification-links` | A notification deep link end to end (notification-service, tiny URL, Mobility link, NotiShell) | `custom-flows/approval-notifications/` |
| `contextual-help` | Contextual help on every screen: a "?" with basic help in a popover and full, searchable help in a wide side panel, per page, section or field; required on new screens and UI corrections | none |
| `settings-redis-indexeddb-cache` | The Redis dirty-check + IndexedDB cache for Settings-driven data | none |
| `browser-print-header-footer` | Multi-page browser print with a repeating header and pinned footer | none |
| `bulk-upload-module` | An Excel bulk-upload module on the core upload framework | `custom-flows/upload/` |
| `abdm-integration-backend` | ABDM M1–M4 in Spring Boot (ABHA, HIP/HIU, HPR/HFR, Fidelius, FHIR) | none |
| `abdm-integration-frontend` | ABDM Angular screens against the abdm-integration-service contract | none |
| `running-locally` | Running UI apps and Spring Boot services locally (local, hybrid, canary-dev), ports | `architecture/` |

### Vendored (upstream copies; only frontmatter is linted)

| Skill | Source | Update by |
|---|---|---|
| `find-skills` | `~/.agents/skills/find-skills/` | re-copying the upstream folder |
| `modern-web-guidance` | `~/.agents/skills/modern-web-guidance/` (Google Chrome's web-platform guides; `guides/` is an offline cache, the skill fetches by id) | re-copying the upstream folder |

## Renamed in 4.17.0

Invoke the new names (`/enterprise-ai-platform:<new>`). Notes written before 4.17.0 use the old ones.

| Old | New |
|---|---|
| `audit-skill` | `audit-logging` |
| `contextual-help-skill` | `contextual-help` |
| `global-filter-pagination-skill` | `global-filter-pagination` |
| `global-filter-skill` | `global-filter` |
| `notification-link-skill` | `notification-links` |
| `pagination-skill` | `pagination` |
| `print-header-footer-browserprint-skill` | `browser-print-header-footer` |
| `running-locally-skill` | `running-locally` |
| `settings-redic-index-db-cache-skill` | `settings-redis-indexeddb-cache` |
| `plan-review-skill` | `plan-review` |

Every skill's `reference/` folder is now `references/`.

## Provenance

| Skill | Origin |
|---|---|
| `abdm-integration-backend`, `abdm-integration-frontend` | Moved from `shared/knowledge/custom-flows/abdm/` (2026-10-13); they had skill frontmatter but were not discoverable. A dangling `loads-after` field was dropped |
| `browser-print-header-footer` | The Redmine #49419 RCA (2026-10-13), extended with fixes from `PrintOrderComponent`, a third independent port |
| `running-locally` | Moved from `shared/knowledge/architecture/running-locally.md` (2026-10-13); split into references (2026-11-13) |
| `settings-redis-indexeddb-cache` | Built and live-verified on the Customize Consult Screen / mandatory-component feature family |
| `global-filter-pagination`, `global-filter`, `pagination` | Built from the All Appointments reference screen; records where standards and knowledge disagree with source |
| `bulk-upload-module` | §13–§14 of `shared/knowledge/custom-flows/upload/core-upload-framework-architecture.md` (4.17.0) |
| `orchestrating-redmine-tasks`, `testing-fixes` | Entry skills for the two playbooks (4.17.0) |
| `clean-coding-standards` | Sampled from core-service, ipd-clinical-service, core-ui-lib, lifetrenz-core and front-desk (keep/correct lists); the lightweight write-time entry to `shared/standards/` |
