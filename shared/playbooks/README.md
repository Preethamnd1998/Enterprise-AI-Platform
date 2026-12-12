# Playbooks

How to run a kind of work end to end with EAP. A playbook sits on top of the contract: it never
overrides §7–§9, the HITL matrix or the kernel's `agents=N` cap. The plugin build ships this folder as
`ai-platform/playbooks/`; read a playbook on demand, never preload it.

Each playbook has a thin entry skill so Claude finds it from the task alone. The skill holds the rules
that always apply and a checklist; each step links to the playbook section with the detail.

| Playbook | Entry skill | Use it for |
|---|---|---|
| [orchestration-playbook.md](orchestration-playbook.md) | `orchestrating-redmine-tasks` | One Redmine task run by an orchestrator and worker sessions: slices, tasks and subtasks, run state in `.eap/runs/`, seven quality gates, one feature branch across several repositories, per-repository commits and MRs |
| [testing-playbook.md](testing-playbook.md) | `testing-fixes` | Testing a fix: testing types, backend and frontend tested independently, sanitized fixtures and API contracts, read-only UAT/PROD verification, changed code vs each environment's data, test matrix, agent checklist and report template. Built from the lths-mgmt testing SOP (`workspace/knowledge/testing-with-real-data-sop.md`); rules changed there must be carried over here |
| [content-authoring-playbook.md](content-authoring-playbook.md) | none (maintainers of this repo; `CLAUDE.md` points to it) | Adding or changing a skill, playbook or knowledge file: where it belongs, frontmatter and size rules, linking across the build, the lint/hook/CI checks, and shipping a version |
