# Claude Code Orchestration Playbook

One Opus 5.5 orchestrator plans the work as slices and judges what comes back. Sonnet 5.5 threads do the
coding, one slice each. A fresh reviewer session checks the combined result only after every thread has finished.
A human steps in only where the risk tier says to.

This playbook runs inside the EAP contract. The kernel's limits still apply: no sub-agents unless
`agents=N`, at most 3 at once. §9 and the [HITL matrix](hitl-matrix.md) decide when a run stops for
approval, and §7–§8 define "done".

Adapted from Lydia Hallie's talk *Rethinking Claude Code Best Practices* (AI Engineer, Nov 2026). The talk
pairs a Fable orchestrator with Opus threads. This playbook uses Opus 5.5 and Sonnet 5.5 instead, and the
reviewer model is only a default.

---

## Roles

| Role | Model | Does | Never does |
|---|---|---|---|
| Orchestrator | Opus 5.5 | Splits the request into slices, and each slice into tasks and subtasks; starts one thread per slice; checks each slice against its definition of done; sends unfinished work back | Writes code |
| Thread | Sonnet 5.5 | Builds one slice task by task, ticks off subtasks, writes the tests, shows real command output for each task and for the slice | Works outside its slice's scope |
| Reviewer | Opus 5.5, fresh session | Reviews the full change after all threads finish, with no context from the sessions that wrote it | Reviews its own work |
| Human | You or your team | Approves by risk tier, owns anything that can't be undone | Reads every diff line by line |

In EAP terms, the orchestrator runs with `agents=3` at most. A plan with more than three independent
slices runs them in waves of three.

---

## Work breakdown: slices, tasks, subtasks

The orchestrator breaks every request into three levels. Parallelism, ownership and review happen at the
slice level. Proof happens at the task level. Subtasks are the thread's checklist.

| Level | What it is | Size | Owned by | Proof of done |
|---|---|---|---|---|
| **Slice** | One feature or block of work that delivers working behaviour end to end, cutting through every layer it needs (UI → API → service → DB) | Fits one thread session; one Redmine issue or sub-issue | One thread | Slice definition of done: the observable behaviour plus the commands that prove it, run after the last task |
| **Task** | One step inside the slice that leaves the code building and its tests green | One commit | The slice's thread, in order | Its own verify command (a scoped test or lint run) with real output |
| **Subtask** | A concrete action inside a task: edit this file, add this test case, wire this endpoint | Minutes | The slice's thread | Ticked off in the thread's report; no separate command |

**How to cut slices**

- **Vertical, not horizontal.** "Allergy alert on order entry" is a slice. "All the DTOs" is not, because
  it can't be tested or demoed alone.
- **Independent where possible.** Slices that don't depend on each other run in parallel. A dependency is
  written as `blocked by S1`, and a blocked slice starts only after its blocker passes the orchestrator's
  check.
- **Thin first.** The first slice is a tracer bullet: the narrowest path that works end to end. Later
  slices widen it with more cases, validation and edge handling.
- **One risk grade per slice.** Each slice gets its own §9 grade. A High or Critical slice (Flyway, auth,
  billing, patient data) is cut as its own slice, so its approval doesn't hold up the low-risk ones.
- **Tests inside the slice.** Each task carries the tests that prove it. There is no separate "testing
  slice".

**Example breakdown**

```text
Goal: Show an allergy warning when a doctor orders a drug the patient is allergic to.  redmine=55xxx

S1  Allergy check API (tracer bullet)                      risk: Medium   blocked by: —
    Done: POST /orders/allergy-check returns the matching allergies; service tests green
    T1  Add the allergy-match query to the repository
        - add findActiveAllergiesByPatient(patientId)
        - repository test: active vs inactive allergies
        Verify: bin/eap-run mvn -q test -Dtest=AllergyRepositoryTest
    T2  Expose the check endpoint
        - service method matchAllergies(order)
        - controller + DTO
        - controller test: match, no match, unknown patient
        Verify: bin/eap-run mvn -q test -Dtest=AllergyCheck*

S2  Warning dialog on order entry                          risk: Low      blocked by: S1
    Done: ordering an allergen shows the dialog; override needs a reason; UI tests green
    T1  Call the check API from the order form
        - add the API constant and service call
        - unit test with a mocked response
        Verify: bin/eap-run npx ng test --include=**/order-entry/**
    T2  Warning dialog with override reason
        - dialog component (PrimeNG)
        - block save until a reason is entered
        - component test: shows, blocks, overrides
        Verify: bin/eap-run npx ng test --include=**/allergy-warning/**

S3  Audit the override                                     risk: High     blocked by: S1
    Done: every override is stored with user, time and reason; approved before start
    ...
```

---

## One-time setup

Set these up once per repo, before the first orchestrated run. Each one removes a reason for a human to
stay in the loop. The config blocks show the general shape only, so check the exact syntax against the
Claude Code docs.

1. **Trim CLAUDE.md.** Keep only what Claude can't learn from the code, such as a service that depends on
   a legacy source nothing in the repo points to. Delete lines that restate the stack or the folder
   layout. Global behaviour already lives in the EAP kernel, and everything else in the contract loads on
   demand. Then run `/doctor prompt-audit` to catch outdated or conflicting instructions across CLAUDE.md,
   skills and settings.
2. **Add hooks that pass or fail.** Lint after every file edit. Run the changed area's tests when a task is
   marked complete, and the full suite before the session ends. Wrap noisy commands in `bin/eap-run` so
   only the exit code, the errors and the failing tests reach the context. A failing hook must exit with
   code **2**, which blocks and sends Claude back to fix it. Exit code 1 doesn't block, so the task still
   counts as done.
3. **Turn on auto mode and describe your trust boundary.** In auto mode a classifier reviews each action.
   By default it trusts only the working folder and the repo's remotes. List anything else you trust, in
   plain English, under `autoMode.environment`.
4. **Write deny rules for anything you can't undo.** Ask of each action: if Claude gets this wrong once,
   can I take it back? Bad code can be reverted, so leave it to the model. Reading `.env`, discarding
   uncommitted changes and pushing to `main`, `development` or a release branch can't be, so deny them. Deny
   rules are checked before the classifier, in every permission mode. Commit them to the repo so cloud
   sessions get them too. MCP stays read-only by allowlist, as the kernel requires.
5. **Set up the cloud environment.** Each cloud session gets a fresh VM, a clean clone and no untracked
   secrets. Allow the extra domains your build needs (`git.lifetrenz.com`, the npm and Maven registries).
   Add API keys as network secrets so the model never sees the values. Write a setup script that installs
   dependencies.
6. **Confirm CI catches what you care about.** The reviewer and the risk tiers rely on CI. If CI doesn't
   test it, nothing in this setup catches it. See [coverage-gate.md](coverage-gate.md).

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

Example hook command, which blocks on failure:

```bash
bin/eap-run npm run lint || exit 2
```

---

## Running a change

You talk only to the orchestrator. The work doesn't reach the reviewer until every slice has passed the
orchestrator's check. Unfinished work goes back to its slice's thread. Confirmed review findings go back
to the orchestrator as new fix tasks inside the slice they belong to.

1. **Brief the orchestrator (Opus 5.5).** Give it the goal, the constraints and what done looks like for
   the whole change. Pass EAP keys where they apply: `redmine=`, `branch=`, `target=`, `agents=`. Use the
   brief template below.
2. **The orchestrator plans.** It emits the §12 analysis blocks, then breaks the work into slices, tasks
   and subtasks (see [Work breakdown](#work-breakdown-slices-tasks-subtasks)). Each slice gets a scope, its
   files, a slice definition of done, its dependencies and its own §9 grade. Each task gets its subtasks
   and an exact verify command.
3. **It stops on High or Critical slices.** DB/Flyway, permissions, auth, billing/financial or patient
   data, and application-scope slices need approval before their thread starts, as the HITL matrix says.
   Low and Medium slices can go ahead meanwhile.
4. **The orchestrator starts threads (Sonnet 5.5).** One session per slice, at most three in parallel,
   and only for slices whose blockers have passed.
5. **Threads build and verify, task by task.** A thread works through its tasks in order. It ticks off
   the subtasks, runs the task's verify command and commits once it's green. After the last task it runs
   the slice's done commands and pastes the real output. Hooks send a thread back on any lint or test
   failure.
6. **The orchestrator checks each slice.** It compares the output with the slice's definition of done
   and with each task's verify result. Anything missing or unproven goes back to the same thread as a gap
   list that names the task.
7. **When all slices pass, it hands off to review.** The orchestrator opens the MR and starts a fresh
   reviewer session (see [Review after completion](#review-after-completion)).
8. **Reviewer findings loop back.** The orchestrator turns each confirmed finding into a fix task, adds
   it to the slice it belongs to (or a new fix slice when it crosses slices), and sends it to a thread. It
   then asks the reviewer to review again.
9. **Human gate by risk tier, then merge.** CI auto-fix handles failing checks. Low-risk MRs can
   auto-merge once checks are green.

---

## Thread rules

A thread's work counts as done when there is proof, not when the thread says so. On long runs a model
makes many small decisions. Clear pass-or-fail checkpoints catch a wrong one faster than reading the full
diff.

- **One slice, one scope.** A thread touches only the files and behaviour in its slice brief. If it finds
  work outside that scope, it reports it to the orchestrator and doesn't do it (contract §3d, scope
  drift).
- **Tasks in order, each one green.** A thread doesn't start the next task until the current task's
  verify command passes and the task is committed. A subtask it can't finish is reported, not skipped.
- **Tests ship with the code.** Every task adds or updates tests that would fail without the change.
- **Show real output.** The final message lists each task with its ticked subtasks and pastes the real
  output of every verify command and of the slice's done commands (through `eap-run`), not a summary.
- **No overrides.** It never skips, disables or weakens a test or hook to get to green.
- **Stop and report when blocked.** It doesn't guess about missing secrets, unclear requirements or
  anything a deny rule blocks.

Why this matters, from the talk: ask for an auth migration and one run might leave the old API in place,
another might migrate only new logins, and a third might log everyone out. A test for each outcome catches
the bad one before review.

---

## Review after completion

The reviewer starts only once every slice has passed, and it reviews the whole MR in a fresh session. It
has none of the context of the sessions that wrote the code, so it can't take their reasoning for
granted. Reviewing the full change at the end catches problems between slices that a per-slice review
would miss.

**What the reviewer checks**

- The full MR against the original brief and each slice's definition of done
- Gaps between slices: interfaces, shared state, migrations, ordering
- Correctness, security, and code paths that have no test
- Each finding comes with the file, the line and a failure scenario

**Confirm before fixing.** A second check, either another fresh session or a subagent, confirms each
reported bug, so threads don't spend time on false alarms. The orchestrator turns confirmed findings into
fix tasks.

### Human review by risk tier

| Change type | §9 risk | Human reviewers | Merge |
|---|---|---|---|
| Docs, copy, config comments | Low | None once checks are green | Auto-merge allowed |
| Ordinary product changes (UI, business logic, service/API) | Low–Medium | 1 | After approval |
| Risky: auth, permissions, billing/financial, patient data, DB/Flyway, infrastructure, anything irreversible | High–Critical | 2 | After both approve |

The tiers come from the talk, and the risk column ties them to contract §9. The MR takes the highest
tier of any slice in it. High and Critical slices also need approval **before** their thread starts
(step 3), not only at merge.

---

## Templates and checklists

Copy these prompts as written and fill in the brackets.

### Orchestrator brief (Opus 5.5)

```text
You are the orchestrator. You do not write code. agents=3
Goal: [what the change achieves]
Constraints: [stack limits, files or areas not to touch, deadlines]
Done means: [observable behaviour + the commands that prove it]
Keys: redmine=[id] branch=[name] target=[dev|stable]

1. Output the §12 analysis blocks.
2. Break the goal into vertical slices (each one a feature or block of work), each slice into tasks
   (one commit each), and each task into subtasks. For each slice give the scope, the files, the
   definition of done with exact commands, its blockers and its §9 risk. For each task give its subtasks
   and an exact verify command.
3. Show me the breakdown. Stop for approval on any High or Critical slice; the others may start.
4. Start one Sonnet 5.5 thread per slice using the slice brief, at most three in parallel, only once a
   slice's blockers have passed.
5. Check each slice against its definition of done and each task's verify output. Send back anything
   that lacks real command output or misses a criterion, with a gap list that names the task.
6. When every slice passes, open the MR and start a fresh reviewer session using the reviewer brief.
7. Turn confirmed review findings into fix tasks in the slice they belong to, then ask for another
   review.
8. Report to me: MR link, risk tier (the highest slice), open questions, and the §13 Execution Summary.
```

### Slice brief for a thread (Sonnet 5.5)

```text
Slice: [S#: name, the feature or block of work]
Scope: [files/areas]; do not change anything outside it.
Slice done means: [observable behaviour]
Slice done commands: [exact commands, run through bin/eap-run]

Tasks (do them in order; commit each one when its verify is green):
T1 [task]
   - [subtask]
   - [subtask]
   Verify: [exact command]
T2 [task]
   - [subtask]
   Verify: [exact command]

Write or update tests that fail without your change.
Finish with each task, its ticked subtasks and the real output of its verify command, then the real
output of the slice done commands.
If blocked, stop and report which task and subtask. Never skip or weaken a test or hook.
```

### Reviewer brief (fresh session, after all slices pass)

```text
Review MR [link] against this brief: [original goal + each slice's done criteria].
You did not write this code. Check correctness, security, untested paths, and gaps between slices.
For each finding, give the file, the line, a failure scenario and the severity.
Recommend a risk tier: docs / ordinary / risky.
```

### Before the first run

- [ ] CLAUDE.md trimmed and `/doctor prompt-audit` clean
- [ ] Lint, task-test and full-suite hooks exit with code 2 on failure
- [ ] Auto mode on, and `autoMode.environment` describes the trusted repos and domains
- [ ] Deny rules committed for secrets, destructive git commands and pushes to protected branches
- [ ] Cloud environment: network allowlist, secrets, setup script
- [ ] CI covers what you care about

### Every run

- [ ] The brief gives a testable definition of done
- [ ] Work cut into vertical slices, each with tasks, subtasks and a slice definition of done
- [ ] Every slice graded for §9 risk, with approval taken first for High or Critical slices
- [ ] Every task has real verify output, and every slice has real done-command output
- [ ] Reviewer started only after all slices passed
- [ ] Findings confirmed before they become fix tasks
- [ ] Human review matches the risk tier
- [ ] Afterwards, note where you still had to step in, and hand that part over next time

Start small: pick one task bigger than you'd normally give Claude, run it end to end, and fix each place
it gets stuck.

---

## Token-efficient setup

Most wasted tokens come from three things: context that gets sent again each turn, a cache that keeps
getting broken, and noisy tool output. Fixing them usually raises quality too, because the model has less
noise to work through. EAP's own layers (meter, governor, checkpoints, MCP profiles) are described in
[CONTEXT-OPTIMIZATION.md](CONTEXT-OPTIMIZATION.md).

### Keep the prompt cache warm

- Set `/model` and `/effort` once, at the start of a session. Changing either mid-conversation can
  invalidate the cache and force a full re-prefill.
- To undo recent turns, use `/rewind` rather than `/compact`. Rewinding keeps the earlier turns cached.
- The cache expires after about an hour. Run `/compact` before you step away, because compacting costs
  less while the cache is still warm. Refresh `.claude/checkpoints/current.md` first, as the kernel asks.
- For API-key use, `ENABLE_PROMPT_CACHING_1H=1` extends the cache from five minutes to one hour.

### Keep context small

- Run `/clear` between tasks. Run `/rename` first if you'll want to come back to the session.
- Run `/context` in a fresh session to see what loads every time. Load only the MCP profile the task
  needs with `bin/mcp-env`, and disable plugins you don't use.
- Keep CLAUDE.md short and move workflow-specific instructions into skills, which load only when needed.
- In a monorepo, layer CLAUDE.md files. The root file holds only pointers and critical gotchas, and each
  subdirectory file holds local conventions. Start sessions from the subdirectory you're working in.
- Use `@file` mentions to attach known files directly, which skips a search or a Read call.
- When you compact, say what to keep, or add a "Compact instructions" section to CLAUDE.md. On a 1M
  model, `/autocompact 200k` brings back automatic compaction at 200k. The EAP meter warns at
  `CTX_BUDGET` (150k).

### Cut noisy output

- Run builds, tests and log tails through `bin/eap-run`. Elsewhere use quiet flags, and list the quiet
  versions in CLAUDE.md so Claude runs them that way.
- Scope test, lint and build commands to the module or service you changed, not the whole workspace.
- Add `permissions.deny` read rules for generated files, build output (`target/`, `dist/`), lockfiles and
  vendored code. There is no `.claudeignore` file, so deny rules are how you exclude files.
- `BASH_MAX_OUTPUT_LENGTH` sets the size above which output is written to a file instead of the context.

### Match the model to the job

- This playbook already does this: Opus 5.5 for planning and judgment, Sonnet 5.5 for the slice threads.
- Send noisy jobs, such as log review or mapping a subsystem, to a subagent defined with `model: haiku`
  or `model: sonnet`. Only its summary comes back into the main session. Light EAP commands already route
  through command frontmatter `model:`.
- Keep exploring and editing in separate sessions. A read-only subagent maps the area and writes its
  findings to a file, and the editing session starts from that file.
- For purely routine sessions, `MAX_THINKING_TOKENS=0` turns thinking off.
- Run `/loop` from a fresh session in a separate terminal, because each loop turn resends the whole
  conversation.

---

## Navigating big repos without slow indexes

Don't use an embedding index. Use the graphs EAP already maintains for flows and architecture, LSP for
symbols, and grep for literal text, and update each only for the files that change. Claude Code itself
moved away from a vector index: early versions used RAG with a local vector database, and the team found
agentic search worked better. It reads the live code, so there's no pipeline to rebuild after every
commit.

| Tool | Build cost on a big repo | Use it for | Keep it fast |
|---|---|---|---|
| `unified-trace` (`saga`, `trace`, `trace_usages`, `trace_impact`) | Already indexed (Knowledge Generator + Code Cortex) | UI → endpoint → service → Kafka → DB flows, callers, change impact | Check `index_status` before trusting a result; re-index only stale projects |
| `knowledge-graph` `get_context_pack` | Already indexed | A cheap overview of a topic | Keep `max_tokens` at 1500 or below |
| `trail` (`ask`, `grep`, `callers`, `skeleton`) | Local, deterministic, no LLM | Repo-local context, every occurrence, exact call edges | `trail build` after big changes |
| LSP plugin | Minutes of cold indexing, held in memory | Go to definition, find references, renames | One server per language; restart after a branch switch or codegen |
| Agentic search (grep, glob, read) | None | Literal text, config strings, TODOs | Use only when the graphs are unavailable or come back unresolved (kernel rule) |
| Embeddings or vector DB | Full embedding pass plus resyncs | Fuzzy "find code like this" searches | Usually not worth it; leave it out unless the graphs, LSP and grep all fail |

**Turn on LSP for symbol work.** It gives exact answers where grep guesses. In CircleCI's test on
vuejs/core (about 149K lines of TypeScript), LSP cut tool-output tokens by about a third. With Sonnet,
cost fell 14% and time fell 34%. Sonnet with grep alone missed some references; with LSP it found all of
them. That matters here because the threads run on Sonnet. Our stacks are TypeScript (Angular WAPP) and
Java (Spring services):

```bash
npm install -g typescript-language-server typescript
# then inside Claude Code
/plugin install typescript-lsp@claude-plugins-official
/reload-plugins
```

Install the Java plugin the same way. Add one line to the repo's CLAUDE.md: graph first for flows, LSP
for symbol navigation, grep for literal text.

**Explore with a subagent.** For a new area, have a cheap read-only subagent map it into a notes file
once. The orchestrator and threads then start from that file instead of each exploring the same code
again.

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
