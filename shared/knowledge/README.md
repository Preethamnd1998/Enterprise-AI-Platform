# Knowledge

Lifetrenz domain knowledge: descriptive facts about how the system **is** (services, flows, data,
known bugs), each claim tagged VERIFIED / INFERRED / NOT VERIFIED. Read only the file a task needs,
never the whole folder. The plugin build ships this folder as `ai-platform/knowledge/`.

| Kind of content | Lives in | Example |
|---|---|---|
| What the system is (facts, maps, flows) | `shared/knowledge/` (here) | how BOM stock reduction works today |
| How to do a task (steps, templates, checklists) | `shared/skills/` | add a paginated list screen |
| Rules code must follow | `shared/standards/`, `shared/rules/` | controller layering |
| How to run a kind of work end to end | `shared/playbooks/` | orchestrate one Redmine task |

## Folders

| Folder | Covers | Related skills |
|---|---|---|
| [architecture/](architecture/README.md) | Service map, repository inventory, dependencies, environments and promotion, Redmine conventions, saga tracing | `running-locally` |
| [custom-flows/](custom-flows/README.md) | Reverse-engineered feature knowledge: approval notifications, BOM, pagination and global filter, upload framework | `notification-links`, `global-filter-pagination` |

## Adding knowledge

- Capture only what was built and verified (`/knowledge-capture` does this from a Redmine id or MR).
- One topic per folder under `custom-flows/`; file names are kebab-case.
- Cite real files, classes and methods; tag each claim VERIFIED, INFERRED or NOT VERIFIED.
- Files over 100 lines start with a `## Contents` list (`node shared/core/content-lint/toc.js <file>`).
- List the new file in its folder's README and in the topic table in `shared/company-profile.md`.
- If the content is a procedure, it belongs in a skill; link the two instead of duplicating.
- `npm run content:lint` checks names, indexes, contents lists and links.
