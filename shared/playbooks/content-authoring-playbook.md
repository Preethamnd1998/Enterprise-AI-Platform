# Content Authoring Playbook

How to add or change what agents read in this platform: skills, playbooks, knowledge, standards and
commands. It follows Anthropic's Agent Skills guidance (progressive disclosure, a description that
says what and when, a SKILL.md under 500 lines, references one level deep), plus this repo's own
build rules. `npm run content:lint` checks every rule marked **(lint)**.

## Contents

- [Pick the right home](#pick-the-right-home)
- [Skills](#skills)
- [Playbooks](#playbooks)
- [Knowledge](#knowledge)
- [Linking across folders](#linking-across-folders)
- [Checks](#checks)
- [Ship it](#ship-it)
- [Sources](#sources)

## Pick the right home

| The content is… | Put it in | Loaded |
|---|---|---|
| A procedure for one kind of task, with steps, templates and checklists | `shared/skills/<name>/SKILL.md` | By Claude, when the description matches the task |
| How to run a whole kind of work end to end (roles, gates, run state) | `shared/playbooks/<name>-playbook.md`, plus a thin skill that points to it | Through that skill, or when a command cites it |
| Facts about how the system is (flows, data, known bugs) | `shared/knowledge/<area>/<topic>.md` | When a skill, command or `company-profile.md` points to it |
| A rule code must follow | `shared/standards/` (code shape) or `shared/rules/` (governance) | By language/layer, per the kernel's lazy-loading rule |
| A user-typed workflow with arguments | `shared/commands/<slug>.md` and `registry.yml` | Only when the user types it |
| Always-on context | `~/.claude/CLAUDE.md` kernel, or a repo's own CLAUDE.md | Every session, so keep it short |

When a document mixes these, split it and link the parts. Example: the upload framework's facts stay
in `shared/knowledge/custom-flows/upload/`, and the how-to is the `bulk-upload-module` skill.

## Skills

### Anatomy

```
shared/skills/<name>/
├── SKILL.md          # frontmatter + the workflow, under 500 lines
├── references/       # detail Claude reads only when a step needs it
├── templates/        # copy-ready files (.tpl)
└── scripts/          # code Claude runs rather than reads (optional)
```

### Frontmatter

```yaml
---
name: settings-redis-indexeddb-cache       # = folder name, lowercase-hyphen, ≤64 chars (lint)
description: "Applies the two-tier … cache for Settings-driven data (…). Use when onboarding …,
  migrating a screen to it, or debugging a stale cached settings value."
metadata:                                  # optional, short strings only
  scope: frontend-backend-cache-architecture
  stack: "angular, indexeddb, spring-boot, redis"
---
```

- `name` matches the folder, uses lowercase letters, digits and hyphens, and contains neither
  "claude" nor "anthropic" **(lint)**. No `-skill` suffix **(lint, warning)**.
- `description` is required, at most 1024 characters, and has no XML/HTML tags **(lint)**. It is the
  only text Claude sees before deciding to load the skill, so write it in the third person as
  *what it does* + *Use when …* with the words a user would actually type **(lint, warning)**.
- Allowed keys: the Agent Skills spec (`name`, `description`, `license`, `compatibility`,
  `metadata`, `allowed-tools`) and Claude Code's extensions (`argument-hint`,
  `disable-model-invocation`, `user-invocable`, `model`, `context`, `agent`, `hooks`, `paths`)
  **(lint, warning)**. Provenance and history belong in the README, not in frontmatter.

### Body

- Under 500 lines **(lint)**. Start with the decision or the checklist, not the history.
- Put a copyable checklist in the workflow, so progress can be tracked step by step.
- Move detail to `references/` (the folder is `references/`, never `reference/` **(lint)**). Every
  reference file is linked from SKILL.md **(lint, warning)** and sits one level below it
  **(lint, warning)**. Files over 100 lines open with `## Contents` **(lint, warning)**; run
  `npm run content:toc -- <file>` to add or refresh it.
- Name the reference implementation in source (class, file, branch) and say what to copy.
- Say what must never be done, and why, in one short list.
- Use the same term for the same thing everywhere; no dates that will go stale ("as of …").
- End with **Related**: the knowledge, playbook and sibling skills this one works with.

### Vendored skills

`find-skills` and `modern-web-guidance` are upstream copies, kept verbatim. Only their frontmatter is
linted (`VENDORED_SKILLS` in `shared/core/content-lint/index.js`). Update them by re-copying.

## Playbooks

- One file per kind of work, `<topic>-playbook.md`, listed in `shared/playbooks/README.md` **(lint)**.
- A playbook sits on top of the contract and never overrides §7–§9, the HITL matrix or `agents=N`.
- Give it a thin entry skill (`orchestrating-redmine-tasks`, `testing-fixes`) whose description
  carries the trigger words. The skill holds the always-true rules and a checklist; each step links
  to the playbook section that holds the detail.
- The playbook names the skills it uses in **Related skills**, so either side leads to the other.

## Knowledge

- Folder per area, kebab-case file names **(lint)**, a README in every folder that lists each file
  and subfolder **(lint)**.
- Only what was built and verified. Tag claims VERIFIED / INFERRED / NOT VERIFIED and cite real
  files, classes and methods. `/knowledge-capture` writes a new file from a Redmine id or MR.
- Add new topics to the table in `shared/company-profile.md`.
- `shared/knowledge/architecture/saga-tracing.md` is pinned by path in the contract kernel; do not
  move or rename it.

## Linking across folders

The plugin build copies `shared/skills/` to `skills/` and the rest of `shared/` to `ai-platform/`,
then rewrites every `shared/...` path to `${CLAUDE_PLUGIN_ROOT}/...`. So:

- Inside a skill, link its own files relatively: `[ui spec](references/ui-spec.md)`.
- Link anything outside the skill as `shared/...`: `[Run state](shared/playbooks/orchestration-playbook.md#run-state)`.
  A `../` link out of a skill folder breaks in the built plugin **(lint)**.
- Inside playbooks and knowledge, relative links between siblings are fine.
- Every link target and heading anchor must exist **(lint)**.

## Checks

| Check | Where it runs | What it does on failure |
|---|---|---|
| `npm run content:lint` | Locally, any time | Lists errors and warnings; exit 1 on errors |
| PostToolUse hook (`.claude/settings.json` → `adapters/claude/hooks/content-lint-hook.js`) | Every Claude Code `Write`/`Edit` of a skill, playbook or knowledge file in this repo | Exit 2: Claude gets the errors and fixes them in the same turn. Warnings go back as context |
| `npm test` (`shared/core/tests/content-lint.test.mjs`) | Locally and in CI | The real tree must have zero errors and zero warnings; each rule is tested on a broken fixture |
| `ci/validate.sh` (`content-lint --strict`) | GitLab `validate` stage | Warnings fail the pipeline too |

A skill that passes lint can still trigger badly. After writing one, try three prompts a user would
really type and check that Claude loads it (and does not load it for a near-miss task).

## Ship it

1. `npm run content:lint && npm test`.
2. Bump `VERSION` (and `.claude-plugin/*.json`). `claude plugin update` reports "already at latest"
   when a rebuilt plugin keeps the same version, so a content change without a bump never reaches
   users.
3. Add a `CHANGELOG.md` entry; list renamed skills as old → new.
4. `npm run plugin:build`, then `npm run plugin:update` and start a new session to pick it up.

## Sources

- Anthropic, *Skill authoring best practices* (platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices)
- Agent Skills specification (agentskills.io/specification)
- Claude Code, *Skills* and *Hooks* (code.claude.com/docs/en/skills, code.claude.com/docs/en/hooks)
