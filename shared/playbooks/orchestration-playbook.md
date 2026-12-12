# Claude Code Orchestration Playbook

An orchestrator plans the work as slices, tasks and subtasks, and judges what comes back against
evidence. Worker sessions build it, each one given a single unit of work and only the context that unit
needs. Every run keeps its plan, state and evidence on disk, so an interrupted run resumes from its last
checkpoint, not from conversation history. An independent reviewer and automated checks examine the
combined result after every slice passes. A human steps in only where the risk tier says to.

**Branch rule:** one Redmine task → one logical feature branch name → a branch of that name in each
affected repository → each repository's own commits → one merge request (MR) set per repository → one
coordinated feature completion.

This playbook runs inside the EAP contract. The kernel's limits still apply: no sub-agents unless
`agents=N`, at most 3 at once. §9 and the [HITL matrix](../../docs/hitl-matrix.md) decide when a run stops for
approval, and §7–§8 define "done". Branch names, base branches and MR types follow the org branching
SOP (bundled mode). Where the SOP and this playbook disagree, the SOP wins; see
[Open conflicts](#open-conflicts).

Adapted from Lydia Hallie's talk *Rethinking Claude Code Best Practices* (AI Engineer, Nov 2026), with an
EAP review that moved it from session-oriented to evidence-driven, stateful orchestration.

> **Status.** The roles, rules, gates and templates are in force now. The run-state layout
> (`.eap/runs/`) and the capabilities in [Roadmap](#roadmap) are conventions the orchestrator follows by
> hand until EAP tooling writes them for it.

---

## Contents

- [Roles](#roles)
- [Models](#models)
- [Work breakdown: slices, tasks, subtasks](#work-breakdown-slices-tasks-subtasks)
- [Branches, repositories and commits](#branches-repositories-and-commits)
- [Run state](#run-state)
- [Execution pipeline: quality gates](#execution-pipeline-quality-gates)
- [Running a change](#running-a-change)
- [Failure handling](#failure-handling)
- [Session rules](#session-rules)
- [Review after completion](#review-after-completion)
- [One-time setup](#one-time-setup)
- [Templates and checklists](#templates-and-checklists)
- [Token-efficient setup](#token-efficient-setup)
- [Navigating big repos without slow indexes](#navigating-big-repos-without-slow-indexes)
- [Roadmap](#roadmap)
- [Open conflicts](#open-conflicts)
- [Related skills](#related-skills)
- [Sources](#sources)

## Roles

| Role | Default model | Does | Never does |
|---|---|---|---|
| Orchestrator | `opus` | Plans slices, tasks and subtasks; registers the affected repositories and owns the run's feature branch identity; writes and updates the run state; schedules sessions from the dependency graph; checks evidence; classifies failures and decides retries; coordinates the per-repository MRs | Writes code |
| Worker session | `sonnet` (by complexity, see [Models](#models)) | Builds one work unit (a task, or a group of tightly coupled subtasks) in the repository worktrees it's assigned, with its tests and real check output | Works outside its unit's scope or its assigned worktrees; creates branches |
| Explorer | `haiku` | Maps an unfamiliar area once, read-only, into the run's task notes | Edits code |
| Reviewer | `opus`, independent session | Reviews every repository MR of the run after all slices pass, together with the security gate's results, with no context from the sessions that wrote it | Reviews its own work |
| Human | You or your team | Approves by risk tier, owns anything that can't be undone, answers ambiguity, decides the release mode | Reads every diff line by line |

---

## Models

Model names are roles, not versions. The workflow never hardcodes a version. The orchestrator resolves
each alias to the model ID available at run time and records the resolved ID in `execution-state.json`.

```yaml
# .eap/orchestration.yaml
models:
  orchestrator:   { default: opus,   override: configurable }
  implementation: { default: sonnet, override: configurable }   # raised by complexity, below
  exploration:    { default: haiku,  override: configurable }
  reviewer:       { default: opus,   independent_session: true }
```

**Choose the implementation model by complexity.** Use `sonnet` by default. Use `opus` for a unit that
changes a cross-service contract, touches a High or Critical area, or has already failed one retry as an
implementation bug. Use `haiku` only for mechanical units such as renames, copy changes or generated
boilerplate with an exact check. Record the choice and the reason in the plan.

---

## Work breakdown: slices, tasks, subtasks

Slices, tasks and subtasks organise the work. They never own branches. Every unit works on the run's one
feature branch, in whichever registered repositories it touches.

| Level | What it is | Defined by | Proof of done |
|---|---|---|---|
| **Run** | One Redmine task or feature | **One logical feature branch name**, created in every affected repository | Every repository MR meets the release criteria |
| **Slice** | One feature or block of work that delivers working behaviour end to end, through every layer it needs (UI → API → service → DB) | The repositories it touches, all on the run's feature branch; may share a repository with other slices | The slice's done commands plus the integration gate, run by the orchestrator |
| **Task** | One step inside the slice that leaves the code building and its tests green | **One meaningful commit in each repository it changes** | Its verify command in each of those repositories, with real output, then the commits |
| **Subtask** | One logical responsibility inside a task: a query and its test, an endpoint and its contract test, a dialog and its component test | **Responsibility, not file count**; one repository | Its check, with real output, then a checkpoint in that repository |

**How to cut slices**

- **Vertical, not horizontal.** "Payer recapture on the billing screen" is a slice. "All the DTOs" is
  not, because it can't be tested or demoed alone.
- **Thin first.** The first slice is a tracer bullet: the narrowest path that works end to end. Later
  slices widen it.
- **Name the repositories.** Each slice lists the registered repositories it touches. A slice never adds
  a branch; a repository not yet registered goes through
  [repository registration](#repository-registration) first.
- **Dependencies are explicit.** They're written as `blocked by S1` and stored in
  `dependency-graph.json`, including edges that cross repositories (a UI slice blocked by the API slice
  in another repository). The scheduler reads them; nobody guesses.
- **One risk grade per slice.** A High or Critical slice (Flyway, auth, billing, patient data) is cut as
  its own slice, so its approval doesn't hold up the low-risk ones.
- **Tests inside the slice.** Each task carries the tests that prove it. Cross-repository integration
  tests are a slice of their own, blocked by the slices they cover.
- **No duplicates.** Before adding a task, the orchestrator checks the plan and the run's findings for
  one that already covers the same responsibility.

### Session boundaries

Sessions isolate context; they aren't a unit of bookkeeping. Start a new session where isolation pays
for itself, and not for every small step.

| Situation | Sessions |
|---|---|
| Implementation and its tests, tightly coupled (the usual task) | **One session** for the task, working through its subtasks with a checkpoint after each |
| Subtasks that are genuinely independent (different repository or module, no shared files) | **Separate sessions**; parallel only under the [Git isolation](#git-isolation) rules |
| Subtasks with different risk profiles | **Always separate**, so the risky one is approved and reviewed on its own |
| A subtask that needs substantial context of its own (another service, a large legacy area) | **Always separate**, so the context doesn't crowd the others |
| A retry after failure | **Fresh session**, given the failure evidence (see [Failure handling](#failure-handling)) |

When a task's subtasks were split across sessions, the session that finishes last in each repository
runs that repository's verify command and makes the task commit there.

### Example breakdown

```text
Redmine 55758: Payer recapture      feature branch: feature/55758-payer-recapture (in every repo below)
Repositories: billing-service, supplementary-service, <ui-repo>

S1  Backend API                                 risk: High (billing)  blocked by: —
    repos: billing-service, supplementary-service
    T1  Recapture endpoint            billing-service          session A (opus: billing, new contract)
        T1.1  service + unit test     check: mvn -q test -Dtest=PayerRecapture*ServiceTest
        T1.2  controller + contract   check: mvn -q test -Dtest=PayerRecaptureControllerTest
        Verify (billing-service)                                         → commit in billing-service
    T2  Payer lookup                  supplementary-service    session B (sonnet, parallel: other repo)
        Verify (supplementary-service)                                   → commit in supplementary-service

S2  Angular integration                         risk: Medium          blocked by: S1
    repos: <ui-repo>
    T1  Recapture action and dialog   <ui-repo>                session C (sonnet)
        Verify (<ui-repo>): npx ng test --include=**/payer-recapture/** → commit in <ui-repo>

S3  Cross-repository integration testing        risk: Medium          blocked by: S1, S2
    repos: billing-service, supplementary-service, <ui-repo>
    T1  End-to-end recapture across the three repos                     → commits where tests live

MRs per repo: [Integration] and [Stable] for billing-service, supplementary-service, <ui-repo>
Merge order: supplementary-service → billing-service → <ui-repo>   (providers before consumers)
```

---

## Branches, repositories and commits

### Branch ownership

| | Before | Now |
|---|---|---|
| Who owns the branch | Each slice had its own branch (`feature/55xxx-s1`, `-s2`, ...) | The run owns one logical name, `feature/<issue-id>-<slug>` |
| How many Git branches | One per slice, in whichever repo the slice touched | One per affected repository, all with the same name |
| What slices do | Created and owned branches | Commit onto the existing repository branches; several slices may share one |
| History | Per slice | Per repository, each with its own base commit, commits and MRs |

- **The name** is `feature/<issue-id>-<slug>`, where `<issue-id>-<slug>` is the feature's folder in
  `lths-mgmt/workspace/features/` (the parent ticket, never a slice's child ticket). The integration
  branch reuses the slug: `int/<issue-id>-<slug>`. A standalone bug fix or refactor uses its own ticket.
- **The base** is `V2-QA` in every repository, per the SOP. A feature branch is never cut from
  `development`.
- **The branches are separate.** They share a name only. Each has its own base commit, history,
  checkpoints and MRs, and nothing is ever merged or squashed across repositories.

### Repository registration

Before the first worker starts, at the planning gate, the orchestrator:

1. Identifies every repository the Redmine task affects, using `unified-trace` `trace_impact` / `saga`
   and the plan's slices.
2. Determines each repository's working directory from the workspace, never by guessing.
3. Identifies each repository's base branch (`V2-QA`).
4. Verifies each working tree is clean. A dirty tree stops the run as an environment issue.
5. Captures each repository's base commit SHA with `git rev-parse`.
6. Generates the common feature branch name, or validates the one given, against the SOP pattern, and
   checks that no repository already has a different branch for this ticket.
7. Creates the branch in each repository (with the worktree the SOP specifies), through `release-flow`.
8. Records all of it in `repositories.json`.

A repository found later (a slice turns out to need another service) is registered the same way before
any unit touches it, and the plan is updated.

```json
{
  "redmine": "55758",
  "featureBranch": "feature/55758-payer-recapture",
  "integrationBranch": "int/55758-payer-recapture",
  "releaseMode": "bundled",
  "repositories": [
    {
      "name": "billing-service",
      "path": "<actual worktree path>",
      "baseBranch": "V2-QA",
      "featureBranch": "feature/55758-payer-recapture",
      "baseCommit": "<sha from git rev-parse>",
      "commits": [{ "unit": "S1/T1", "sha": "<sha>" }],
      "mrs": [{ "type": "integration", "url": "<url>", "status": "open" },
              { "type": "stable", "url": "<url>", "status": "draft" }],
      "mergeOrder": 2
    }
  ]
}
```

The values are always real repository metadata. Placeholders like these appear only in documentation.

### Git isolation

- **One active writer per Git working tree.** Two sessions never write to the same worktree at once.
- **The same repository means sequential by default.** Units that change the same repository run in
  order in its feature worktree, as the SOP requires.
- **Parallel work in the same repository needs a worker worktree.** Git won't check out one branch in
  two worktrees, so a parallel worker gets a temporary local branch `wip/<issue-id>-<slug>/<unit>`, cut
  from the feature branch head, in its own worktree. It's never pushed. The orchestrator verifies its
  ancestry (`git merge-base --is-ancestor <feature-head> <wip-head>`), fast-forwards or rebases it onto
  the feature branch, then deletes it. If the rebase conflicts, that's an architecture conflict, not
  something a worker resolves. This needs the SOP owner's agreement first (see
  [Open conflicts](#open-conflicts)).
- **Different repositories can run in parallel** within the concurrency limit.
- **No overwrites.** A worker never resets, stashes, checks out or cleans another worker's uncommitted
  changes. The deny rules block the destructive commands.
- **Ancestry before integration.** Before any MR, the orchestrator checks each repository's feature
  branch still descends from its recorded base commit and contains every recorded commit.

### Commits and checkpoints

- **A checkpoint after each passed subtask, per repository.** It's stored in `checkpoints/<repo>/` as
  the base commit plus a patch, not as a git commit, so the history stays clean and a failed retry rolls
  back only that repository.
- **One meaningful commit per completed task in each repository it changes**, made after that
  repository's verify passes. The message starts `S<n> #<ticket>: ` as the SOP requires. A task that
  spans three repositories makes three commits, one in each.
- **Every commit SHA is recorded** against its repository and unit ID in `repositories.json` and
  `execution-state.json`.
- **No rewriting across repositories.** Squash a slice's fixups within one repository before the next
  slice starts there. Never rewrite pushed commits, and never combine histories of different
  repositories.
- **Evidence is kept.** Every check, verify and gate output goes to `evidence/<repo>/`, with its commit
  hash. The MR descriptions carry the summary.
- **No automatic push to protected branches** (`V2-QA`, `development`, `main`). This is enforced by deny
  rules, not by trusting the orchestrator to remember.

---

## Run state

Every run keeps its own structured state, so no session depends on another session's conversation.

```text
.eap/
├── orchestration.yaml           # model routing, concurrency, retry limits, branch pattern (committed)
└── runs/                        # gitignored; evidence summary goes into the MRs
    └── <run-id>/                # e.g. 2026-12-11-55758-payer-recapture
        ├── plan.json            # slices, tasks, subtasks, repos per unit, done criteria, checks, risk, model
        ├── repositories.json    # feature branch; per repo: path, base, base commit, commits, MRs, merge order
        ├── execution-state.json # status of every unit, resolved model IDs, retries, checkpoint per repo
        ├── dependency-graph.json# blocked-by edges, including cross-repository ones
        ├── findings.json        # review and gate findings, confirmed or not, and their fix tasks
        ├── checkpoints/<repo>/  # one entry per passed subtask: base commit + patch, for resume
        ├── task-notes/          # explorer maps and per-task context, written once, reused
        └── evidence/<repo>/     # raw check/verify/gate output and commit hashes, per unit
```

`execution-state.json` records one entry per unit:

```json
{
  "id": "S1/T1", "status": "passed", "model": "claude-opus-5-5", "session": "A",
  "repos": ["billing-service"],
  "attempts": [{ "n": 1, "result": "implementation_bug", "evidence": "evidence/billing-service/S1-T1-a1.log" },
               { "n": 2, "result": "passed",             "evidence": "evidence/billing-service/S1-T1-a2.log" }],
  "checkpoints": { "billing-service": "checkpoints/billing-service/S1-T1.2.patch" },
  "commits":     { "billing-service": "<sha>" },
  "tokens": 48210
}
```

**What a session receives, and nothing more:**

1. The original objective and the feature branch name, from `plan.json`
2. Its assigned unit: scope, the repositories and worktree paths it may write to, files, done criteria
3. The relevant architecture context, from `task-notes/` or a `get_context_pack` / `trace_impact` result
4. Earlier units' outputs (commit SHAs per repository), only if its unit depends on them
5. The exact verify command for each repository it changes

**Resume.** After an interruption, the orchestrator reads `repositories.json` and
`execution-state.json`. It checks that each repository's feature branch still contains its recorded
commits, skips every passed unit, and restores the in-progress unit's last checkpoint in each repository
it touched. Then it starts that unit again. Nothing is rebuilt from conversation history.

---

## Execution pipeline: quality gates

A run passes seven gates in order. A gate that fails stops the run at that point; it isn't waved through.

| # | Gate | When | Checks | Owner / tool |
|---|---|---|---|---|
| 1 | **Planning** | Before any session | Requirements, scope, dependencies, acceptance criteria, §9 risk per slice, release mode, repository registration | Orchestrator, §12 blocks; human approval for High/Critical |
| 2 | **Architecture** | Before a slice starts | API contracts between repositories, DB/Flyway changes, affected services and UI, backward compatibility, merge order | `unified-trace` `trace_impact` / `saga`; human approval for a contract or DB change |
| 3 | **Implementation** | Per task, per repository | Code, unit tests, lint, compile | Worker session; hooks exit 2 on failure |
| 4 | **Integration** | Per slice, and once across repositories | Repository-level regression (contract §8), cross-repository integration and contract tests, ancestry and expected commits per repository | Orchestrator runs the done commands |
| 5 | **Security** | Before review | Secrets in each diff, authorization paths, sensitive and patient data, dependency vulnerabilities | `/security-review`, a secret scan, `npm audit` / OWASP dependency-check, per repository |
| 6 | **Independent review** | After gates 1–5 | Correctness, maintainability, security, acceptance criteria, gaps between slices and between repositories | Reviewer session, given gate 5's results |
| 7 | **Release** | Before merge | CI green and human approval per repository MR, merge order respected, all required MRs ready | CI + human |

---

## Running a change

You talk only to the orchestrator.

1. **Brief the orchestrator.** Give it the goal, the constraints and what done looks like. Pass EAP keys
   where they apply: `redmine=`, `branch=` (the feature branch name, if already chosen), `target=`,
   `agents=`. Use the brief template below.
2. **Planning gate.** The orchestrator emits the §12 blocks and writes `plan.json` and
   `dependency-graph.json`. It confirms the release mode (this playbook implements the SOP's bundled
   mode). It registers every affected repository and creates the feature branch in each, writing
   `repositories.json`. It shows you the breakdown and stops for approval on any High or Critical
   slice. Low and Medium slices may go ahead.
3. **Architecture gate.** For each slice, it runs `trace_impact` on the planned changes and records the
   affected services, APIs, UI, DB and cross-repository contracts in `task-notes/`. It sets the MR merge
   order (providers before consumers). A contract or DB change needs your approval.
4. **Schedule.** It starts every unit whose blockers have passed, up to the concurrency limit and under
   the [Git isolation](#git-isolation) rules. Each session gets the five inputs from
   [Run state](#run-state).
5. **Build and checkpoint (implementation gate).** A worker session builds its unit in its assigned
   worktrees, runs each subtask's check, and checkpoints per repository. It runs each changed
   repository's verify command and commits there once it's green. The output goes to `evidence/<repo>/`.
6. **Check the evidence.** The orchestrator compares each unit's evidence with its done criteria and
   records the commit SHAs. A pass updates `execution-state.json` and `repositories.json`. A miss is
   classified and handled per [Failure handling](#failure-handling).
7. **Integration gate.** After a slice's last task, the orchestrator runs the slice's done commands in
   every repository it touched. After the last slice, it runs the cross-repository integration checks
   and verifies each repository's ancestry and expected commits.
8. **Security gate,** then **independent review.** The orchestrator opens the MRs for each affected
   repository (see [Merge requests](#merge-requests)), runs the security checks, and starts an
   independent reviewer session with the brief, every MR and the security results.
9. **Findings loop back.** Each finding is confirmed by a second check before it enters `findings.json`
   as a fix task in its slice, on the feature branch of the right repository. Fixes go through steps
   4–7, then the reviewer reviews again.
10. **Release gate.** Each repository MR needs CI green and human approval by risk tier. They merge in
    the recorded order. The Redmine task is complete only when every required MR meets the release
    criteria.

### Concurrency

The scheduler runs every unit whose dependencies have passed, as many at once as the limits allow:

- **The `agents=N` cap.** The kernel allows at most 3. Raising it is a change to the kernel, not to this
  playbook.
- **One writer per worktree.** Units in the same repository run in order unless each gets its own
  worker worktree (see [Git isolation](#git-isolation)).
- **Resource limits.** One build per module at a time, one session per shared test database.
- **Risk.** A High or Critical unit runs only once approved, and never alongside a unit that touches the
  same files.

### Merge requests

1. Identify every affected repository from `repositories.json`.
2. Verify each repository's feature branch contains every recorded commit and descends from its base
   commit.
3. Run repository-level verification in each.
4. Run the cross-repository integration checks.
5. Create the MRs per repository, as the SOP requires: one `[Integration]` MR from
   `int/<issue-id>-<slug>` into `development`, and later one `[Stable]` MR from the feature branch into
   `V2-QA`.
6. Link every MR to the same Redmine task. For a cross-repository feature, also link them to the release
   train Coordination Issue in `Config-Files` with the shared `release-train:<slug>` label.
7. Record every MR's URL and status in `repositories.json`.
8. Merge dependent MRs in the recorded order: a provider's MR before the consumer's MR that depends on
   it.
9. Keep the Redmine task open until every required repository MR meets the release criteria.

---

## Failure handling

Every failed unit is classified first, and the class decides the next step. Classifying first is what
stops the same task from failing five times in a row.

| Failure class | Signs | Action |
|---|---|---|
| Implementation bug | Check fails on the unit's own code | Retry in a fresh session with the failure evidence and what was already tried |
| Test failure | A test is wrong, flaky or tests the wrong thing | Diagnose first, then fix the test or the code, whichever is wrong; never weaken the assertion |
| Environment issue | Missing dependency, service down, credentials, network, a dirty working tree, a branch name already taken | **Stop and report.** No retry |
| Requirement ambiguity | The done criteria can be read two ways | **Ask you.** No retry until answered |
| Architecture conflict | The unit can't be done without changing another slice's contract or scope, or a worker branch won't rebase cleanly onto the feature branch | **Return to the orchestrator** to re-plan |
| Security issue | A secret, an authz gap, patient data exposure | **Stop for human review** |

**Bounded retries.** By default a unit gets at most **2 implementation retries**, set as `retry.max` in
`orchestration.yaml`. After that it's escalated to you, with the evidence from every attempt. The second
retry may switch the unit to `opus` (see [Models](#models)). A retry first restores the unit's
checkpoint in each repository it touched.

**Failure memory.** Each failed attempt's approach and evidence stays in `execution-state.json`. A retry
brief lists the approaches already ruled out, so the next session doesn't repeat them. A failure worth
remembering beyond this run becomes a `trail note`.

---

## Session rules

A unit is done when its evidence proves it, not when the session says so.

- **One unit, one scope.** A session touches only the files in its brief, in the worktrees it's
  assigned. If it finds work outside that scope, it reports it and doesn't do it (contract §3d, scope
  drift).
- **No branch work.** Workers never create, switch, rename, merge or push branches. The orchestrator
  owns the feature branch through `release-flow`.
- **Tests ship with the code.** Every task adds or updates tests that would fail without the change.
- **Checkpoint, then move on.** After each subtask's check passes, the session checkpoints in that
  repository before the next one.
- **Show real output.** Paste the actual check and verify output (through `eap-run`) and the commit
  hash for each repository, not a summary.
- **No overrides.** Never skip, disable or weaken a test or hook to get to green.
- **Classify, don't guess.** When blocked, report the failure class and the evidence (see
  [Failure handling](#failure-handling)).

Why this matters, from the talk: ask for an auth migration and one run might leave the old API in place,
another might migrate only new logins, and a third might log everyone out. A test for each outcome catches
the bad one before review.

---

## Review after completion

The reviewer starts only once every slice has passed the integration gate and the security gate has run.
It reviews every repository MR of the run in an independent session, with none of the context of the
sessions that wrote the code.

**What the reviewer checks**

- Every MR against the original brief and each slice's definition of done
- Gaps between slices and between repositories: contracts, shared state, migrations, merge order
- Correctness, maintainability, security, and code paths that have no test
- The security gate's results: each result is either confirmed or explained
- Each finding comes with the repository, the file, the line, a failure scenario and the severity

**Confirm before fixing.** A second check, either another independent session or a subagent, confirms
each reported bug before it becomes a fix task.

### Human review by risk tier

| Change type | §9 risk | Human reviewers | Merge |
|---|---|---|---|
| Docs, copy, config comments | Low | None once checks are green | Auto-merge allowed |
| Ordinary product changes (UI, business logic, service/API) | Low–Medium | 1 | After approval |
| Risky: auth, permissions, billing/financial, patient data, DB/Flyway, infrastructure, anything irreversible | High–Critical | 2 | After both approve |

Each repository MR takes the highest tier of the slices that changed that repository, and the run
reports the highest tier overall. High and Critical slices need approval **before** they start (gate 1),
not only at merge.

---

## One-time setup

Set these up once per repo, before the first orchestrated run. The config blocks show the general shape
only, so check the exact syntax against the Claude Code docs.

1. **Trim CLAUDE.md.** Keep only what Claude can't learn from the code. Global behaviour already lives in
   the EAP kernel. Then run `/doctor prompt-audit` to catch outdated or conflicting instructions.
2. **Add hooks that pass or fail.** Lint after every edit, the task's tests when a task completes, and
   the full suite before the session ends, all wrapped in `bin/eap-run`. A failing hook must exit with
   code **2**, which blocks. Exit code 1 doesn't.
3. **Turn on auto mode and describe your trust boundary** under `autoMode.environment`.
4. **Write deny rules for anything you can't undo:** reading `.env`, discarding uncommitted changes, and
   pushing to `main`, `development` or `V2-QA`. Commit them so cloud sessions get them too. MCP stays
   read-only by allowlist.
5. **Set up the cloud environment:** network allowlist (`git.lifetrenz.com`, the npm and Maven
   registries), API keys as network secrets, and a setup script.
6. **Add `.eap/orchestration.yaml`** and put `.eap/runs/` in `.gitignore`.
7. **Confirm CI and the security tools cover what you care about.** If CI doesn't test it, nothing here
   catches it. See [coverage-gate.md](../../docs/coverage-gate.md).

```json
{
  "autoMode": {
    "environment": "Trusted: this repo and its origin remote (git.lifetrenz.com). Trusted domains: registry.npmjs.org, repo.maven.apache.org."
  },
  "permissions": {
    "deny": [
      "Read(./.env)", "Read(~/.ssh/**)",
      "Bash(git push origin main)", "Bash(git push origin development)", "Bash(git push origin V2-QA)",
      "Bash(git reset --hard*)", "Bash(git checkout -- *)", "Bash(git clean -f*)", "Bash(git stash drop*)"
    ]
  }
}
```

```yaml
# .eap/orchestration.yaml (continued)
concurrency: { max: 3, writers_per_worktree: 1 }   # never above the kernel's agents cap
retry:       { max: 2, escalate_model_on: 2 }
branch:
  feature:      "feature/<issue-id>-<slug>"     # one name, created in every affected repository
  integration:  "int/<issue-id>-<slug>"
  worker:       "wip/<issue-id>-<slug>/<unit>"  # local only, never pushed; see Open conflicts
  base:         V2-QA
  release_mode: bundled                         # confirmed per feature at the planning gate
```

---

## Templates and checklists

Copy these prompts as written and fill in the brackets.

### Orchestrator brief

```text
You are the orchestrator. You do not write code. agents=3
Goal: [what the change achieves]
Constraints: [stack limits, files or areas not to touch, deadlines]
Done means: [observable behaviour + the commands that prove it]
Keys: redmine=[id] branch=[feature/<issue-id>-<slug>, if chosen] target=[dev|stable]

1. Planning gate: §12 blocks; write plan.json and dependency-graph.json under .eap/runs/<run-id>/.
   Cut vertical slices > tasks > subtasks; give each unit its repositories, scope, files, done
   criteria, exact check per repository and model. Confirm the release mode.
2. Register every affected repository: real path, base branch V2-QA, clean tree, base commit SHA.
   Use one feature branch name for all of them, create it in each through release-flow, and write
   repositories.json. Show me; stop on High/Critical slices.
3. Architecture gate: trace_impact per slice into task-notes/; record cross-repository contracts and
   the MR merge order. Stop on contract or DB changes.
4. Schedule every unit whose blockers passed, within concurrency.max and one writer per worktree.
   Group tightly coupled subtasks into one session; separate independent, different-risk or
   context-heavy ones.
5. Check each unit's evidence and record its commit SHA per repository. Classify every failure;
   retry implementation bugs at most retry.max times with the evidence; else follow the failure table.
6. Integration gate per slice and across repositories, with ancestry checks; then the security gate;
   then the MRs for each repository and an independent reviewer session.
7. Confirm findings, add them to findings.json as fix tasks, rerun, ask for another review.
8. Keep execution-state.json and repositories.json current after every step. Report: the feature
   branch, every repository MR with its status and merge order, risk tier, open questions, evidence
   summary, tokens per unit, and the §13 Execution Summary.
```

### Worker brief

```text
Objective: [one line from plan.json]
Unit: [S#/T# or S#/T#.#–T#.#: name]   Model: [resolved ID]
Feature branch: [feature/<issue-id>-<slug>] (already checked out; do not create, switch or push branches)
Repositories and worktrees you may write to: [repo: path] [repo: path]
Scope: [files/areas]; do not change anything outside it.
Context: [task-notes/... file]; depends on: [earlier units' commit SHAs per repo, only if needed]
Done means: [criteria]
Subtask checks: [T#.1 (repo): command] [T#.2 (repo): command]
Verify: [repo: exact command, run through bin/eap-run] (one per repository you change)
Already tried (retry only): [approach + why it failed, from execution-state.json]

Build each subtask with its test; the test must fail without your change. Run its check, then
checkpoint in that repository. When every subtask passes, run each repository's verify and make one
commit per repository: S<n> #<ticket>: [task]
Finish with the real output of every check and verify, and the commit hash for each repository.
If blocked, stop and report the failure class and evidence. Never skip or weaken a test or hook.
```

### Reviewer brief (independent session, after the security gate)

```text
Review the MRs for Redmine [id], feature branch [feature/<issue-id>-<slug>]:
[repo: MR link] [repo: MR link] [repo: MR link]   Merge order: [repo → repo → repo]
Against this brief: [original goal + each slice's done criteria].
Security gate results: [evidence/<repo>/security-*.log]
You did not write this code. Check correctness, maintainability, security, untested paths, gaps
between slices and between repositories, and whether the merge order is safe. Confirm or explain each
security result.
For each finding, give the repository, the file, the line, a failure scenario and the severity.
Recommend a risk tier per MR: docs / ordinary / risky.
```

### Before the first run

- [ ] CLAUDE.md trimmed and `/doctor prompt-audit` clean
- [ ] Lint, task-test and full-suite hooks exit with code 2 on failure
- [ ] Auto mode on, with `autoMode.environment` describing the trusted repos and domains
- [ ] Deny rules committed for secrets, destructive git commands and pushes to protected branches
- [ ] Cloud environment: network allowlist, secrets, setup script
- [ ] `.eap/orchestration.yaml` added (with the branch pattern) and `.eap/runs/` gitignored
- [ ] CI and security tools cover what you care about

### Every run

- [ ] Release mode confirmed, and the run has one feature branch name
- [ ] Every affected repository registered with its real path, base branch, clean tree and base commit
- [ ] The same feature branch name exists in every affected repository; no slice created a branch
- [ ] `plan.json` gives each unit its repositories, a testable definition of done, exact checks and a model
- [ ] Every slice graded for §9 risk; High/Critical approved before start
- [ ] Architecture gate recorded affected services, APIs, UI, DB, cross-repository contracts and merge order
- [ ] Never more than one writer in a worktree
- [ ] Every unit has evidence; every task has one commit in each repository it changed, with SHAs recorded
- [ ] Every slice passed the integration gate; cross-repository checks and ancestry checks passed
- [ ] Every failure classified; no unit past `retry.max` without escalation
- [ ] Security gate ran before review; findings confirmed before they became fix tasks
- [ ] MRs for every repository, all linked to the Redmine task, merged in the recorded order
- [ ] Human review matches each MR's risk tier
- [ ] Redmine task closed only after every required MR met the release criteria
- [ ] Afterwards, note where you still had to step in, and hand that part over next time

Start small: pick one task bigger than you'd normally give Claude, run it end to end, and fix each place
it gets stuck.

---

## Token-efficient setup

Most wasted tokens come from three things: context that gets sent again each turn, a cache that keeps
getting broken, and noisy tool output. The run state already removes the biggest repeat cost, which is
every session exploring the same code. EAP's own layers (meter, governor, checkpoints, MCP profiles) are
described in [CONTEXT-OPTIMIZATION.md](../../docs/CONTEXT-OPTIMIZATION.md).

### Keep the prompt cache warm

- Set `/model` and `/effort` once, at the start of a session. Changing either mid-conversation can
  invalidate the cache.
- To undo recent turns, use `/rewind` rather than `/compact`; rewinding keeps the earlier turns cached.
- The cache expires after about an hour. Run `/compact` before you step away, after refreshing
  `.claude/checkpoints/current.md` as the kernel asks.
- For API-key use, `ENABLE_PROMPT_CACHING_1H=1` extends the cache from five minutes to one hour.

### Keep context small

- Give each session only the five inputs from [Run state](#run-state), with no history.
- Run `/context` in a fresh session to see what loads every time. Load only the MCP profile the task
  needs with `bin/mcp-env`, and disable plugins you don't use.
- Keep CLAUDE.md short and move workflow-specific instructions into skills.
- In a monorepo, layer CLAUDE.md files and start sessions from the subdirectory you're working in.
- Use `@file` mentions to attach known files directly.
- The EAP meter warns at `CTX_BUDGET` (150k). On a 1M model, `/autocompact 200k` brings back automatic
  compaction.

### Cut noisy output

- Run builds, tests and log tails through `bin/eap-run`, and write the full output to `evidence/<repo>/`.
- Scope test, lint and build commands to the module or service you changed.
- Add `permissions.deny` read rules for generated files, build output (`target/`, `dist/`), lockfiles and
  vendored code. There is no `.claudeignore`.
- `BASH_MAX_OUTPUT_LENGTH` sets the size above which output is written to a file instead of the context.

### Match the model to the job

- Use the routing in [Models](#models): `opus` to plan and judge, `sonnet` to build, `haiku` to explore
  and for mechanical units.
- Send noisy jobs, such as log review or mapping a subsystem, to an explorer subagent. Only its summary
  comes back, written to `task-notes/`.
- For purely routine sessions, `MAX_THINKING_TOKENS=0` turns thinking off.
- Run `/loop` from a fresh session in a separate terminal.

---

## Navigating big repos without slow indexes

Don't use an embedding index. Use the graphs EAP already maintains for flows and architecture, LSP for
symbols, and grep for literal text. Claude Code itself moved away from a vector index: the team found
agentic search over the live code worked better than RAG.

| Tool | Build cost on a big repo | Use it for | Keep it fast |
|---|---|---|---|
| `unified-trace` (`saga`, `trace`, `trace_usages`, `trace_impact`) | Already indexed | Flows, callers, the architecture gate's change impact, finding the affected repositories | Check `index_status` first; re-index only stale projects |
| `knowledge-graph` `get_context_pack` | Already indexed | A cheap overview for a session's context input | Keep `max_tokens` at 1500 or below |
| `trail` (`ask`, `grep`, `callers`, `skeleton`) | Local, deterministic | Repo-local context, every occurrence, exact call edges, learnings | `trail build` after big changes |
| LSP plugin | Minutes of cold indexing | Definitions, references, renames | One server per language; restart after a branch switch |
| Agentic search (grep, glob, read) | None | Literal text, config strings | Only when the graphs are unavailable or unresolved (kernel rule) |
| Embeddings or vector DB | Full pass plus resyncs | Fuzzy "find code like this" | Usually not worth it |

**Turn on LSP for symbol work.** In CircleCI's test on vuejs/core (about 149K lines of TypeScript), LSP
cut tool-output tokens by about a third. With Sonnet, cost fell 14% and time fell 34%, and Sonnet found
every reference where grep alone missed some.

```bash
npm install -g typescript-language-server typescript
# then inside Claude Code
/plugin install typescript-lsp@claude-plugins-official
/reload-plugins
```

Install the Java plugin the same way. Add one line to the repo's CLAUDE.md: graph first for flows, LSP
for symbol navigation, grep for literal text.

---

## Roadmap

These capabilities turn the conventions above into tooling. The table shows which existing EAP piece each
one builds on.

| Priority | Capability | Purpose | Builds on |
|---|---|---|---|
| P0 | Structured execution state and resumability (recovery manager) | Write and read `.eap/runs/`, resume from per-repository checkpoints | `.claude/checkpoints/` |
| P0 | Repository registry and feature-branch creation | Register affected repositories, create one branch name in each, write `repositories.json` | `release-flow`, `trace_impact` |
| P0 | Bounded retries and failure classification | Enforce `retry.max` and the failure table | — |
| P0 | Risk-based approval before sensitive operations | Block High/Critical units until approved | §9, HITL matrix, deny rules |
| P1 | Smarter session boundaries and worktree isolation | Group or split units; one writer per worktree | — |
| P1 | Task-level commit strategy and evidence collector | Per-repository checkpoints, commits and evidence | `bin/eap-run` |
| P1 | Integration, regression and security gates | Run gates 4–5 automatically per slice, per repository and across repositories | coverage gate, CI |
| P1 | Multi-repository MR coordinator | Create, link and order per-repository MRs; hold the Redmine task until all are ready | `release-flow`, Coordination Issue |
| P1 | Configurable model routing | Resolve aliases to model IDs at run time | command frontmatter `model:` |
| P1 | Dependency-aware scheduler | Run ready units within concurrency, worktree and resource limits | `dependency-graph.json` |
| P1 | Context retrieval planner and change impact analyzer | Fetch only relevant code and docs; list affected repositories, services, APIs, UI, DB | `unified-trace`, `knowledge-graph` |
| P2 | Session cost tracker and agent performance metrics | Tokens, cost, time and success rate per unit and model | `ctx-meter`, `ctx-report` |
| P2 | Failure memory and task deduplication | Avoid repeated approaches and duplicate work across runs | trail learnings, `findings.json` |

---

## Open conflicts

These need a decision outside this playbook. Until then, the SOP wins.

1. **Release mode.** The SOP lets Jerry pick, per feature, either **bundled** mode (one feature branch
   per repository, which this playbook implements) or **continuous** mode (one branch per slice). The
   rule against branches per slice holds only for bundled features. A continuous feature can't follow
   this playbook's branch rule until the SOP changes or the orchestrator gets a continuous variant.
2. **Parallel workers in one repository.** The SOP says one worktree per feature per repository and runs
   slices in that repository in order. The `wip/` worker worktrees in [Git isolation](#git-isolation)
   are an addition the SOP doesn't mention. They stay local and are folded into the feature branch
   before anything is pushed, but they need the SOP owner's agreement before use. Until then, run
   same-repository units in order.
3. **Base branch.** The SOP cuts feature branches from `V2-QA`. Examples that show `development` as the
   base don't match the SOP and aren't used here.

---

## Related skills

- `orchestrating-redmine-tasks`: the entry skill for this playbook (rules that always hold + run checklist).
- `testing-fixes`: how a worker proves its unit (implementation gate) and how the integration gate is run.
- `fix-plan`: the evidence-backed plan a fix slice starts from.
- Feature skills (`global-filter-pagination`, `audit-logging`, `notification-links`, …) are loaded by the worker session that builds the unit, not by the orchestrator.

## Sources

- *Maximizing the value of your Claude Code sessions* (Lydia Hallie, Anthropic)
- *How Claude Code works in large codebases* (Anthropic)
- *Claude Code and LSP* (CircleCI)
- *Claude Code best practices, now that you're out of the loop* (notes on the talk)
- *Rethinking Claude Code Best Practices* write-up
- *Code retrieval: grep, RAG, or both?*
- *Claude Code token optimization* (the `.claudeignore` correction)
- Org branching SOP, bundled mode (`lths-sandbox/.agent/agents/release-flow/BRANCHING-SOP-BRIEF.md`)
- EAP: [contract](../contract.md) §3, §7–§9, §12–§13 · [HITL matrix](../../docs/hitl-matrix.md) ·
  [CONTEXT-OPTIMIZATION](../../docs/CONTEXT-OPTIMIZATION.md)
