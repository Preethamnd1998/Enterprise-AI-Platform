# Playbooks

How to run a kind of work end to end with EAP. A playbook sits on top of the contract: it never
overrides §7–§9, the HITL matrix or the kernel's `agents=N` cap. The plugin build ships this folder as
`ai-platform/playbooks/`; read a playbook on demand, never preload it.

| Playbook | Use it for |
|---|---|
| [orchestration-playbook.md](orchestration-playbook.md) | One Redmine task run by an orchestrator and worker sessions: slices, tasks and subtasks, run state in `.eap/runs/`, seven quality gates, one feature branch across several repositories, per-repository commits and MRs |
