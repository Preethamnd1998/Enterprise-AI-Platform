# Enterprise AI Platform (EAP)

The source of the `enterprise-ai-platform` and `knowledge-graph` plugins: the execution contract,
commands, skills, playbooks, standards, knowledge and the MCP servers they use, built for Claude Code,
OpenCode and Cursor. `shared/` is the single source of truth; adapters and builds are generated from it.

## Layout

| Path | Holds |
|---|---|
| `shared/contract.md` | The execution contract. Its kernel section is hash-pinned by `shared/contract.md.sha256` (CI fails on drift) |
| `shared/skills/` | Model-invoked skills, one folder each. Catalogue: `shared/skills/README.md` |
| `shared/playbooks/` | End-to-end procedures (orchestration, testing, content authoring) |
| `shared/knowledge/` | Lifetrenz domain facts; every folder has a README index |
| `shared/standards/`, `shared/rules/` | Code-shape standards and governance rules, loaded by language/layer |
| `shared/commands/` | User-typed slash commands; `registry.yml` registers them |
| `shared/core/` | Node CLI: plugin build/install, MCP registry, runtime, content lint. Tests in `shared/core/tests/` |
| `shared/mcp-tools/` | Vendored MCP servers shipped in the plugin |
| `adapters/<client>/` | Thin per-client glue only; never copy shared content here (CI job `no-dup-shared`) |
| `dist/` | Build output, gitignored. Never edit it; change `shared/` and rebuild |

## Commands

```bash
npm test                         # all core tests (node --test), includes content lint on the real tree
npm run content:lint             # skills, playbooks, knowledge; add --strict to fail on warnings
npm run content:toc -- <file>    # add or refresh a '## Contents' list
sh ci/validate.sh                # what the GitLab validate stage runs
npm run plugin:build             # build dist/plugins/ from shared/
npm run plugin:install:claude    # dry run; add -- --apply to install
```

## Rules

- Adding or changing a skill, playbook or knowledge file: follow
  `shared/playbooks/content-authoring-playbook.md`. A PostToolUse hook (`.claude/settings.json`) lints
  each edit and blocks on errors; fix them before moving on.
- Link outside a skill folder only as `shared/...`; the build relocates skills and rewrites those paths.
- Never move `shared/knowledge/architecture/saga-tracing.md`: the contract kernel names that path.
- Changing the kernel section of `shared/contract.md` means regenerating `shared/contract.md.sha256`.
- A release bumps `VERSION` and the versions in `.claude-plugin/*.json`, and adds a `CHANGELOG.md`
  entry. Without a version bump `claude plugin update` reports "already at latest".
- Never commit `.env`, `paths.local.env` or anything under `dist/`.
- Commits use conventional prefixes scoped to the area: `docs(playbooks): …`, `feat(core): …`,
  `refactor(skills): …`.
