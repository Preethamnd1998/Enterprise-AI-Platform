---
name: testing-fixes
description: "Tests a Lifetrenz fix or feature before its MR: backend and frontend tested on their own, joined by one sanitized fixture and an API contract, then verified read-only against real data in every environment the MR will reach, ending in a test report with modes, counts and evidence. Use when asked to test a fix, write a test matrix or test report, capture a masked fixture, or check a change against UAT or PROD data."
metadata:
  scope: workflow
---

# Testing a fix

This skill is the entry point; the procedure, templates and checklists are in
`shared/playbooks/testing-playbook.md`. Code-shape rules for tests are in
`shared/standards/testing/README.md` (read it first when writing test code).

## Rules that always hold

- Never start the full application stack by default. A full-stack or E2E run happens only when the
  ticket owner asks, in an approved environment.
- UAT and PROD are read-only. PROD reads need the ticket owner's approval. Never print credentials or
  patient data; fixtures are masked.
- Every claim in the report names its execution mode, its layer and its evidence. "Tests pass" without
  counts and scope is not evidence.
- Data-correction scripts are written, never executed.

## Workflow

```
- [ ] 1. Plan: changed classes/components by layer, test matrix (one row per case, mode + type), target environments
- [ ] 2. Backend on its own (Angular not running): changed tests, regression suite, slices only if query/HTTP semantics changed
- [ ] 3. Frontend on its own (backend not running): component/service specs against the shared fixture
- [ ] 4. Shared BE/UI contract: one sanitized fixture both sides test against
- [ ] 5. Read-only real-data verification in each environment the MR reaches
- [ ] 6. Environment readiness: changed code vs each environment's data
- [ ] 7. Report with the playbook's template
```

| Step | Playbook section |
|---|---|
| Who does what | [Roles](shared/playbooks/testing-playbook.md#roles) |
| The full ordered pass | [Running a test pass](shared/playbooks/testing-playbook.md#running-a-test-pass) |
| Modes and types | [Execution modes](shared/playbooks/testing-playbook.md#execution-modes), [Types of testing](shared/playbooks/testing-playbook.md#types-of-testing) |
| Fixtures | [Test data and fixtures](shared/playbooks/testing-playbook.md#test-data-and-fixtures) |
| Backend, frontend, contract | [Backend](shared/playbooks/testing-playbook.md#backend-on-its-own), [Frontend](shared/playbooks/testing-playbook.md#frontend-on-its-own), [Contract](shared/playbooks/testing-playbook.md#shared-beui-contract) |
| Real data and environments | [Real data](shared/playbooks/testing-playbook.md#read-only-real-data-verification), [Environment readiness](shared/playbooks/testing-playbook.md#environment-readiness-changed-code-vs-each-environments-data) |
| Memory and scope | [Resources and scope](shared/playbooks/testing-playbook.md#resources-and-scope) |
| Report and checklists | [Templates](shared/playbooks/testing-playbook.md#templates), [Checklists](shared/playbooks/testing-playbook.md#checklists) |

## Related skills

- Feature skills carry their own verification lists; run them inside this pass:
  `global-filter-pagination` (QA checklist), `audit-logging` (review checklist),
  `settings-redis-indexeddb-cache` (testing and verification), `notification-links` (verification
  matrix), `contextual-help` (QA checklist).
- `running-locally`: bring up only the one service or app a layer test needs.
- `orchestrating-redmine-tasks`: where this pass sits in an orchestrated run.
