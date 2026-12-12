---
name: orchestrating-redmine-tasks
description: "Runs one Redmine task as an orchestrator with worker and reviewer sessions: slices, tasks and subtasks, run state on disk in .eap/runs/, seven quality gates, one feature branch name across every affected repository, per-repository commits and MRs. Use when asked to orchestrate or plan-and-run a multi-slice or multi-repository task, resume an interrupted run, or write a worker or reviewer brief."
metadata:
  scope: workflow
---

# Orchestrating a Redmine task

This skill is the entry point; the procedure is `shared/playbooks/orchestration-playbook.md`. Read
only the playbook section the current step names.

## Limits that always hold

- The EAP kernel caps sub-agents: none unless `agents=N`, at most 3 at once.
- Contract §9 and the HITL matrix decide when the run stops for approval. High or Critical slices
  (DB/Flyway, permissions, auth, billing, patient data) always stop.
- Contract §7–§8 define "done". A gate that fails stops the run; it is never waved through.
- The org branching SOP wins over the playbook where they disagree.
- One Redmine task → one feature branch name → that branch in each affected repository.

## Workflow

Copy this checklist into the run's `task-notes/` and tick it as you go:

```
- [ ] 1. Brief taken (goal, constraints, done criteria, redmine=, branch=, target=, agents=)
- [ ] 2. Planning gate: §12 blocks, plan.json, dependency-graph.json, repositories.json, approval for High/Critical
- [ ] 3. Architecture gate: trace_impact per slice, merge order (providers before consumers)
- [ ] 4. Units scheduled within agents=N and one writer per worktree
- [ ] 5. Implementation gate: each worker's evidence in evidence/<repo>/, commits recorded
- [ ] 6. Integration gate: slice done commands, then cross-repository checks and ancestry
- [ ] 7. Security gate, then independent reviewer session
- [ ] 8. Findings confirmed and looped back as fix tasks
- [ ] 9. Release gate: CI green and approval per MR, merged in recorded order
```

| Step | Playbook section |
|---|---|
| Roles, models, session boundaries | [Roles](shared/playbooks/orchestration-playbook.md#roles), [Work breakdown](shared/playbooks/orchestration-playbook.md#work-breakdown-slices-tasks-subtasks) |
| Branches, repository registration, worktrees | [Branches, repositories and commits](shared/playbooks/orchestration-playbook.md#branches-repositories-and-commits) |
| What is written to `.eap/runs/` | [Run state](shared/playbooks/orchestration-playbook.md#run-state) |
| The seven gates | [Execution pipeline](shared/playbooks/orchestration-playbook.md#execution-pipeline-quality-gates) |
| Step-by-step run, concurrency, MRs | [Running a change](shared/playbooks/orchestration-playbook.md#running-a-change) |
| A unit missed its done criteria | [Failure handling](shared/playbooks/orchestration-playbook.md#failure-handling) |
| Orchestrator, worker and reviewer briefs | [Templates and checklists](shared/playbooks/orchestration-playbook.md#templates-and-checklists) |

## Related skills

- `testing-fixes`: how a worker proves its unit (implementation gate) and how the orchestrator runs
  the integration gate.
- `fix-plan` (lths-mgmt, or the plugin copy): the evidence-backed plan a fix slice starts from.
