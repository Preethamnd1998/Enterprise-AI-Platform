# Claude Code Orchestration Playbook

An orchestrator plans the work as slices, tasks and subtasks, and judges what comes back against
evidence. Worker sessions build it, each one given a single unit of work and only the context that unit
needs. Every run keeps its plan, state and evidence on disk, so an interrupted run resumes from its last
checkpoint, not from conversation history. An independent reviewer and automated checks examine the
combined result after every slice passes. A human steps in only where the risk tier says to.

This playbook runs inside the EAP contract. The kernel's limits still apply: no sub-agents unless
`agents=N`, at most 3 at once. §9 and the [HITL matrix](hitl-matrix.md) decide when a run stops for
approval, and §7–§8 define "done".

Adapted from Lydia Hallie's talk *Rethinking Claude Code Best Practices* (AI Engineer, Nov 2026), with an
EAP review that moved it from session-oriented to evidence-driven, stateful orchestration.

> **Status.** The roles, rules, gates and templates are in force now. The run-state layout
> (`.eap/runs/`) and the capabilities in [Roadmap](#roadmap) are conventions the orchestrator follows by
> hand until EAP tooling writes them for it.

---

## Roles

| Role | Default model | Does | Never does |
|---|---|---|---|
| Orchestrator | `opus` | Plans slices, tasks and subtasks; writes and updates the run state; schedules sessions from the dependency graph; checks evidence; classifies failures and decides retries | Writes code |
| Worker session | `sonnet` (by complexity, see [Models](#models)) | Builds one work unit (a task, or a group of tightly coupled subtasks), with its tests and real check output | Works outside its unit's scope |
| Explorer | `haiku` | Maps an unfamiliar area once, read-only, into the run's task notes | Edits code |
| Reviewer | `opus`, independent session | Reviews the full change after all slices pass, together with the security gate's results, with no context from the sessions that wrote it | Reviews its own work |
| Human | You or your team | Approves by risk tier, owns anything that can't be undone, answers ambiguity | Reads every diff line by line |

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

| Level | What it is | Defined by | Proof of done |
|---|---|---|---|
| **Slice** | One feature or block of work that delivers working behaviour end to end, through every layer it needs (UI → API → service → DB) | One Redmine issue or sub-issue; **one branch** | The slice's done commands plus the integration gate, run by the orchestrator |
| **Task** | One step inside the slice that leaves the code building and its tests green | **One meaningful commit** | Its verify command, with real output, then the commit |
| **Subtask** | One logical responsibility inside a task: a query and its test, an endpoint and its contract test, a dialog and its component test | **Responsibility, not file count** | Its check, with real output, then a checkpoint |

**How to cut slices**

- **Vertical, not horizontal.** "Allergy alert on order entry" is a slice. "All the DTOs" is not, because
  it can't be tested or demoed alone.
- **Thin first.** The first slice is a tracer bullet: the narrowest path that works end to end. Later
  slices widen it.
- **Dependencies are explicit.** They're written as `blocked by S1` and stored in
  `dependency-graph.json`. The scheduler reads them; nobody guesses.
- **One risk grade per slice.** A High or Critical slice (Flyway, auth, billing, patient data) is cut as
  its own slice, so its approval doesn't hold up the low-risk ones.
- **Tests inside the slice.** Each task carries the tests that prove it. There is no separate "testing
  slice".
- **No duplicates.** Before adding a task, the orchestrator checks the plan and the run's findings for
  one that already covers the same responsibility.

### Session boundaries

Sessions isolate context; they aren't a unit of bookkeeping. Start a new session where isolation pays
for itself, and not for every small step.

| Situation | Sessions |
|---|---|
| Implementation and its tests, tightly coupled (the usual task) | **One session** for the task, working through its subtasks with a checkpoint after each |
| Subtasks that are genuinely independent (different module, no shared files) | **Separate sessions**, run in parallel |
| Subtasks with different risk profiles | **Always separate**, so the risky one is approved and reviewed on its own |
| A subtask that needs substantial context of its own (another service, a large legacy area) | **Always separate**, so the context doesn't crowd the others |
| A retry after failure | **Fresh session**, given the failure evidence (see [Failure handling](#failure-handling)) |

When a task's subtasks were split across sessions, the session that finishes last runs the task's
verify command and makes the task commit.

### Example breakdown

```text
Goal: Show an allergy warning when a doctor orders a drug the patient is allergic to.  redmine=55xxx

S1  Allergy check API (tracer bullet)      risk: Medium  blocked by: —   branch: feature/55xxx-s1
    Done: POST /orders/allergy-check returns the matching allergies
    T1  Allergy-match query                                      session A (sonnet)
        T1.1  findActiveAllergiesByPatient + repository test     check: mvn -q test -Dtest=AllergyRepositoryTest
        Verify: bin/eap-run mvn -q test -Dtest=AllergyRepositoryTest            → commit
    T2  Check endpoint                                           session B (opus: new API contract)
        T2.1  service matchAllergies(order) + unit test          check: -Dtest=AllergyMatchServiceTest
        T2.2  controller + DTO + contract test                   check: -Dtest=AllergyCheckControllerTest
        Verify: bin/eap-run mvn -q test -Dtest=AllergyCheck*                    → commit

S2  Warning dialog on order entry          risk: Low     blocked by: S1  branch: feature/55xxx-s2
    T1  Call the check API from the order form                   session C (sonnet)
    T2  Warning dialog with override reason                      session C (same: tightly coupled)
        Verify: bin/eap-run npx ng test --include=**/allergy-warning/**         → commit

S3  Audit the override                     risk: High    blocked by: S1  branch: feature/55xxx-s3
    T1  Store user, time and reason per override                 session D (separate: High risk)
    ...approved before start
```

---

## Run state

Every run keeps its own structured state, so no session depends on another session's conversation.

```text
.eap/
├── orchestration.yaml           # model routing, concurrency, retry limits (committed)
└── runs/                        # gitignored; evidence summary goes into the MR
    └── <run-id>/                # e.g. 2026-12-11-55xxx-allergy-warning
        ├── plan.json            # slices, tasks, subtasks, done criteria, checks, risk, model per unit
        ├── execution-state.json # status of every unit, resolved model IDs, retries, current checkpoint
        ├── dependency-graph.json# blocked-by edges the scheduler reads
        ├── findings.json        # review and gate findings, confirmed or not, and their fix tasks
        ├── checkpoints/         # one entry per passed subtask: base commit + patch, for resume
        ├── task-notes/          # explorer maps and per-task context, written once, reused
        └── evidence/            # raw check/verify/gate output, commit hashes, per unit
```

`execution-state.json` records one entry per unit:

```json
{
  "id": "S1/T2", "status": "passed", "model": "claude-opus-5-5", "session": "B",
  "attempts": [{ "n": 1, "result": "implementation_bug", "evidence": "evidence/S1-T2-a1.log" },
               { "n": 2, "result": "passed",            "evidence": "evidence/S1-T2-a2.log" }],
  "checkpoint": "checkpoints/S1-T2.2.patch", "commit": "4f2c9e1", "tokens": 48210
}
```

**What a session receives, and nothing more:**

1. The original objective, one line from `plan.json`
2. Its assigned unit: scope, files, done criteria
3. The relevant architecture context, from `task-notes/` or a `get_context_pack` / `trace_impact` result
4. Earlier units' outputs, only if its unit depends on them
5. The exact verify command

**Resume.** After an interruption, the orchestrator reads `execution-state.json`, skips every passed
unit, restores the last checkpoint of the unit in progress, and starts it again. Nothing is rebuilt from
conversation history.

---

## Commits and branches

- **One branch per slice.** The branch is cut from the target branch per the branching SOP.
- **A checkpoint after each passed subtask.** Store it in `checkpoints/` as the base commit plus a patch,
  not as a git commit, so the history stays clean and a failed retry can roll back to it.
- **One meaningful commit per completed task**, made after its verify passes, as a conventional commit
  message that names the task.
- **Evidence is kept.** Every check, verify and gate output goes to `evidence/`, with its commit hash. The
  MR description carries the summary.
- **No automatic push to protected branches.** This is enforced by deny rules, not by trusting the
  orchestrator to remember.

---

## Execution pipeline: quality gates

A run passes seven gates in order. A gate that fails stops the run at that point; it isn't waved through.

| # | Gate | When | Checks | Owner / tool |
|---|---|---|---|---|
| 1 | **Planning** | Before any session | Requirements, scope, dependencies, acceptance criteria, §9 risk per slice | Orchestrator, §12 blocks; human approval for High/Critical |
| 2 | **Architecture** | Before a slice starts | API contracts, DB/Flyway changes, affected services and UI, backward compatibility | `unified-trace` `trace_impact` / `saga`; human approval for a contract or DB change |
| 3 | **Implementation** | Per task | Code, unit tests, lint, compile | Worker session; hooks exit 2 on failure |
| 4 | **Integration** | Per slice | Cross-module integration, API contract tests, regression suite for the touched area (contract §8) | Orchestrator runs the slice's done commands |
| 5 | **Security** | Before review | Secrets in the diff, authorization paths, sensitive and patient data, dependency vulnerabilities | `/security-review`, a secret scan, `npm audit` / OWASP dependency-check |
| 6 | **Independent review** | After gates 1–5 | Correctness, maintainability, security, acceptance criteria, gaps between slices | Reviewer session, given gate 5's results |
| 7 | **Release** | Before merge | CI green, human approval by risk tier, MR complete, merge readiness | CI + human |

---

## Running a change

You talk only to the orchestrator.

1. **Brief the orchestrator.** Give it the goal, the constraints and what done looks like. Pass EAP keys
   where they apply: `redmine=`, `branch=`, `target=`, `agents=`. Use the brief template below.
2. **Planning gate.** The orchestrator emits the §12 blocks and writes `plan.json` and
   `dependency-graph.json`. It shows you the breakdown and stops for approval on any High or Critical
   slice. Low and Medium slices may go ahead.
3. **Architecture gate.** For each slice, it runs `trace_impact` on the planned changes and records the
   affected services, APIs, UI and DB in `task-notes/`. A contract or DB change needs your approval.
4. **Schedule.** It starts every unit whose blockers have passed, up to the concurrency limit (see
   [Concurrency](#concurrency)). Each session gets the five inputs from [Run state](#run-state).
5. **Build and checkpoint (implementation gate).** A worker session builds its unit, runs each
   subtask's check, and checkpoints. It runs the task's verify command and commits once it's green. The
   output goes to `evidence/`.
6. **Check the evidence.** The orchestrator compares each unit's evidence with its done criteria. A pass
   updates `execution-state.json`. A miss is classified and handled per
   [Failure handling](#failure-handling).
7. **Integration gate.** After a slice's last task, the orchestrator runs the slice's done commands and
   the regression tests for the touched area.
8. **Security gate,** then **independent review.** The orchestrator opens the MR, runs the security
   checks, and starts an independent reviewer session with the brief and the security results.
9. **Findings loop back.** Each finding is confirmed by a second check before it enters `findings.json`
   as a fix task in its slice. Fixes go through steps 4–7, then the reviewer reviews again.
10. **Release gate.** CI green and human approval by risk tier, then merge. CI auto-fix handles failing
    checks, and Low-risk MRs can auto-merge once checks are green.

### Concurrency

The scheduler runs every unit whose dependencies have passed, as many at once as the limits allow:

- **The `agents=N` cap.** The kernel allows at most 3. Raising it is a change to the kernel, not to this
  playbook.
- **Resource limits.** One build per module at a time, one session per shared test database, and nothing
  that would make two sessions edit the same file.
- **Risk.** A High or Critical unit runs only once approved, and never alongside a unit that touches the
  same files.

---

## Failure handling

Every failed unit is classified first, and the class decides the next step. Classifying first is what
stops the same task from failing five times in a row.

| Failure class | Signs | Action |
|---|---|---|
| Implementation bug | Check fails on the unit's own code | Retry in a fresh session with the failure evidence and what was already tried |
| Test failure | A test is wrong, flaky or tests the wrong thing | Diagnose first, then fix the test or the code, whichever is wrong; never weaken the assertion |
| Environment issue | Missing dependency, service down, credentials, network | **Stop and report.** No retry |
| Requirement ambiguity | The done criteria can be read two ways | **Ask you.** No retry until answered |
| Architecture conflict | The unit can't be done without changing another slice's contract or scope | **Return to the orchestrator** to re-plan |
| Security issue | A secret, an authz gap, patient data exposure | **Stop for human review** |

**Bounded retries.** By default a unit gets at most **2 implementation retries**, set as `retry.max` in
`orchestration.yaml`. After that it's escalated to you, with the evidence from every attempt. The second
retry may switch the unit to `opus` (see [Models](#models)).

**Failure memory.** Each failed attempt's approach and evidence stays in `execution-state.json`. A retry
brief lists the approaches already ruled out, so the next session doesn't repeat them. A failure worth
remembering beyond this run becomes a `trail note`.

---

## Session rules

A unit is done when its evidence proves it, not when the session says so.

- **One unit, one scope.** A session touches only the files in its brief. If it finds work outside that
  scope, it reports it and doesn't do it (contract §3d, scope drift).
- **Tests ship with the code.** Every task adds or updates tests that would fail without the change.
- **Checkpoint, then move on.** After each subtask's check passes, the session checkpoints before the next
  one.
- **Show real output.** Paste the actual check and verify output (through `eap-run`) and the commit hash,
  not a summary.
- **No overrides.** Never skip, disable or weaken a test or hook to get to green.
- **Classify, don't guess.** When blocked, report the failure class and the evidence (see
  [Failure handling](#failure-handling)).

Why this matters, from the talk: ask for an auth migration and one run might leave the old API in place,
another might migrate only new logins, and a third might log everyone out. A test for each outcome catches
the bad one before review.

---

## Review after completion

The reviewer starts only once every slice has passed the integration gate and the security gate has run.
It reviews the whole MR in an independent session, with none of the context of the sessions that wrote
the code.

**What the reviewer checks**

- The full MR against the original brief and each slice's definition of done
- Gaps between slices: interfaces, shared state, migrations, ordering
- Correctness, maintainability, security, and code paths that have no test
- The security gate's results: each result is either confirmed or explained
- Each finding comes with the file, the line, a failure scenario and the severity

**Confirm before fixing.** A second check, either another independent session or a subagent, confirms
each reported bug before it becomes a fix task.

### Human review by risk tier

| Change type | §9 risk | Human reviewers | Merge |
|---|---|---|---|
| Docs, copy, config comments | Low | None once checks are green | Auto-merge allowed |
| Ordinary product changes (UI, business logic, service/API) | Low–Medium | 1 | After approval |
| Risky: auth, permissions, billing/financial, patient data, DB/Flyway, infrastructure, anything irreversible | High–Critical | 2 | After both approve |

The MR takes the highest tier of any slice in it. High and Critical slices need approval **before** they
start (gate 1), not only at merge.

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
   pushing to `main`, `development` or a release branch. Commit them so cloud sessions get them too. MCP
   stays read-only by allowlist.
5. **Set up the cloud environment:** network allowlist (`git.lifetrenz.com`, the npm and Maven
   registries), API keys as network secrets, and a setup script.
6. **Add `.eap/orchestration.yaml`** and put `.eap/runs/` in `.gitignore`.
7. **Confirm CI and the security tools cover what you care about.** If CI doesn't test it, nothing here
   catches it. See [coverage-gate.md](coverage-gate.md).

```json
{
  "autoMode": {
    "environment": "Trusted: this repo and its origin remote (git.lifetrenz.com). Trusted domains: registry.npmjs.org, repo.maven.apache.org."
  },
  "permissions": {
    "deny": [
      "Read(./.env)", "Read(~/.ssh/**)",
      "Bash(git push origin main)", "Bash(git push origin development)",
      "Bash(git reset --hard*)", "Bash(git checkout -- *)"
    ]
  }
}
```

```yaml
# .eap/orchestration.yaml (continued)
concurrency: { max: 3 }          # never above the kernel's agents cap
retry:       { max: 2, escalate_model_on: 2 }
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
Keys: redmine=[id] branch=[name] target=[dev|stable]

1. Planning gate: §12 blocks; write plan.json and dependency-graph.json under .eap/runs/<run-id>/.
   Cut vertical slices > tasks (one commit each) > subtasks (one responsibility each). Give each
   unit its scope, files, done criteria, exact check and model. Show me; stop on High/Critical slices.
2. Architecture gate: trace_impact per slice into task-notes/. Stop on contract or DB changes.
3. Schedule every unit whose blockers passed, within concurrency.max. Group tightly coupled subtasks
   into one session; separate independent, different-risk or context-heavy ones.
4. Check each unit's evidence. Classify every failure; retry implementation bugs at most retry.max
   times with the evidence; otherwise follow the failure table.
5. Integration gate per slice, then the security gate, then an independent reviewer session.
6. Confirm findings, add them to findings.json as fix tasks, rerun, ask for another review.
7. Keep execution-state.json current after every step. Report: MR link, risk tier, open questions,
   evidence summary, tokens per unit, and the §13 Execution Summary.
```

### Worker brief

```text
Objective: [one line from plan.json]
Unit: [S#/T# or S#/T#.#–T#.#: name]   Branch: [slice branch]   Model: [resolved ID]
Scope: [files/areas]; do not change anything outside it.
Context: [task-notes/... file]; depends on: [earlier units' commits, only if needed]
Done means: [criteria]
Subtask checks: [T#.1: command] [T#.2: command]
Verify: [exact command, run through bin/eap-run]
Already tried (retry only): [approach + why it failed, from execution-state.json]

Build each subtask with its test; the test must fail without your change. Run its check, then checkpoint.
When every subtask passes, run verify and make one commit: [type]([scope]): [task]
Finish with the real output of every check and of verify, and the commit hash.
If blocked, stop and report the failure class and evidence. Never skip or weaken a test or hook.
```

### Reviewer brief (independent session, after the security gate)

```text
Review MR [link] against this brief: [original goal + each slice's done criteria].
Security gate results: [evidence/security-*.log]
You did not write this code. Check correctness, maintainability, security, untested paths, and gaps
between slices. Confirm or explain each security result.
For each finding, give the file, the line, a failure scenario and the severity.
Recommend a risk tier: docs / ordinary / risky.
```

### Before the first run

- [ ] CLAUDE.md trimmed and `/doctor prompt-audit` clean
- [ ] Lint, task-test and full-suite hooks exit with code 2 on failure
- [ ] Auto mode on, with `autoMode.environment` describing the trusted repos and domains
- [ ] Deny rules committed for secrets, destructive git commands and pushes to protected branches
- [ ] Cloud environment: network allowlist, secrets, setup script
- [ ] `.eap/orchestration.yaml` added and `.eap/runs/` gitignored
- [ ] CI and security tools cover what you care about

### Every run

- [ ] `plan.json` gives each unit a testable definition of done, an exact check and a model
- [ ] Every slice graded for §9 risk; High/Critical approved before start
- [ ] Architecture gate recorded affected services, APIs, UI and DB
- [ ] Session boundaries follow the table: coupled work together, independent or risky work apart
- [ ] Every unit has evidence; every task has one commit; every slice passed the integration gate
- [ ] Every failure classified; no unit past `retry.max` without escalation
- [ ] Security gate ran before review; findings confirmed before they became fix tasks
- [ ] Human review matches the risk tier
- [ ] Afterwards, note where you still had to step in, and hand that part over next time

Start small: pick one task bigger than you'd normally give Claude, run it end to end, and fix each place
it gets stuck.

---

## Token-efficient setup

Most wasted tokens come from three things: context that gets sent again each turn, a cache that keeps
getting broken, and noisy tool output. The run state already removes the biggest repeat cost, which is
every session exploring the same code. EAP's own layers (meter, governor, checkpoints, MCP profiles) are
described in [CONTEXT-OPTIMIZATION.md](CONTEXT-OPTIMIZATION.md).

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

- Run builds, tests and log tails through `bin/eap-run`, and write the full output to `evidence/`.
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
| `unified-trace` (`saga`, `trace`, `trace_usages`, `trace_impact`) | Already indexed | Flows, callers, the architecture gate's change impact | Check `index_status` first; re-index only stale projects |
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
| P0 | Structured execution state and resumability (recovery manager) | Write and read `.eap/runs/`, resume from checkpoints | `.claude/checkpoints/` |
| P0 | Bounded retries and failure classification | Enforce `retry.max` and the failure table | — |
| P0 | Risk-based approval before sensitive operations | Block High/Critical units until approved | §9, HITL matrix, deny rules |
| P1 | Smarter session boundaries | Group or split units by coupling, risk and context size | — |
| P1 | Task-level commit strategy and evidence collector | Checkpoints, one commit per task, evidence per unit | `bin/eap-run` |
| P1 | Integration, regression and security gates | Run gates 4–5 automatically per slice and per MR | coverage gate, CI |
| P1 | Configurable model routing | Resolve aliases to model IDs at run time | command frontmatter `model:` |
| P1 | Dependency-aware scheduler | Run ready units within concurrency and resource limits | `dependency-graph.json` |
| P1 | Context retrieval planner and change impact analyzer | Fetch only relevant code and docs; list affected services, APIs, UI, DB | `unified-trace`, `knowledge-graph` |
| P2 | Session cost tracker and agent performance metrics | Tokens, cost, time and success rate per unit and model | `ctx-meter`, `ctx-report` |
| P2 | Failure memory and task deduplication | Avoid repeated approaches and duplicate work across runs | trail learnings, `findings.json` |

---

## Sources

- *Maximizing the value of your Claude Code sessions* (Lydia Hallie, Anthropic)
- *How Claude Code works in large codebases* (Anthropic)
- *Claude Code and LSP* (CircleCI)
- *Claude Code best practices, now that you're out of the loop* (notes on the talk)
- *Rethinking Claude Code Best Practices* write-up
- *Code retrieval: grep, RAG, or both?*
- *Claude Code token optimization* (the `.claudeignore` correction)
- EAP: [contract](../shared/contract.md) §3, §7–§9, §12–§13 · [HITL matrix](hitl-matrix.md) ·
  [CONTEXT-OPTIMIZATION](CONTEXT-OPTIMIZATION.md)
