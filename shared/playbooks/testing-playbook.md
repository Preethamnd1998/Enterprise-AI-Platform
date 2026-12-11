---
type: Knowledge
title: SOP — testing a fix with independent BE / UI layers and read-only real data
description: Mandatory testing architecture — types of testing (positive, negative, boundary, edge, regression …), full-or-targeted BE / UI build and test, changed code vs each environment's data (dev, V2-QA, UAT, PROD), backend and frontend tested independently (no full stack, never both at once), shared sanitized fixtures and API contracts, resource-aware execution order, an execution mode on every test, and read-only UAT/PROD verification with credential and PHI safety. Includes the test matrix, AI-agent checklist and final report template. Worked example — #55961 Lab Results Review on Aster PROD.
tags: [testing, sop, fixtures, contract, junit, mockito, jasmine, karma, playwright, prod-data, read-only, resources]
status: draft
generated: { by: claude-code/lths-mgmt, at: 2026-12-10T05:30:00Z }
stale_after: 2027-06-30T00:00:00Z
---

# SOP — testing a fix with independent BE / UI layers and read-only real data

**Backend and frontend are tested independently.** Neither needs the other running, and the
full application stack is never started by default. Confidence comes from tests on each layer,
**shared sanitized fixtures and an API contract** that both layers are tested against, and
**read-only verification on real data**. A full-stack test runs only when the change needs it,
in an approved environment.

Worked example throughout: **#55961**, where Lab Results Review shows the doctor's own tests,
one row per encounter. Changes were in lis-service and clinical-casesheet, verified on Aster
PROD `LTHS-LIS`.

Contents: [1 Rules](#1-rules) · [2 Execution modes](#2-execution-modes) ·
[2b Types of testing](#2b-types-of-testing) · [3 Test data and fixtures](#3-test-data-and-fixtures) ·
[4 Backend, independently](#4-backend-independently) · [5 Frontend, independently](#5-frontend-independently) ·
[6 Shared BE/UI contract](#6-shared-beui-contract) · [7 Read-only real-data verification](#7-read-only-real-data-verification) ·
[7b Will it work when deployed?](#7b-will-it-work-when-deployed-changed-code-vs-each-environments-data) ·
[8 Resource-aware execution order](#8-resource-aware-execution-order) ·
[8b Build and test: full or targeted](#8b-build-and-test-full-or-targeted) · [9 Test matrix](#9-test-matrix) ·
[10 AI-agent checklist](#10-ai-agent-checklist) · [11 Final report template](#11-final-report-template)

---

## 1. Rules

### Architecture (mandatory)

1. **Do not start the entire application stack by default.** No Spring Boot app plus Angular app
   plus microservices just to check a fix.
2. **Never run backend and frontend builds or tests at the same time.** Finish one layer, stop its
   processes, then start the other.
3. **Backend tests never need Angular. Frontend tests never need Spring Boot.** The UI mocks the
   API with saved fixtures; the backend never needs a browser.
4. **Use the smallest sufficient scope.** Prefer a unit test over a slice, and a slice over
   `@SpringBootTest`. Use Testcontainers or a local DB only when DB behaviour matters and memory allows.
   **Required exception** (`lths-sandbox/CODING_STANDARDS.md`, "Full-context load"): every backend
   change also has at least one test that boots the real application context (`@SpringBootTest`,
   real auto-configuration, Keycloak included), with the toggle OFF and ON when there is a toggle.
   This starts **one backend service's context only**, not the full stack: no Angular, no other
   services. If the repo has no such test yet (lis-service has none today), add one with the
   change, or record it in the report as a known gap with the reason.
5. **Use no live database for a test that a fixture can cover reliably.**
6. **Every test states its execution mode** (see §2) and which layer it validates.
7. **Do not claim more than a mode proves.**
   - Mocked dependencies are not integration testing.
   - Fixture tests do not prove production data is correct.
   - A shared fixture does not replace a real backend-to-frontend integration test.
8. **Playwright, E2E and FULL-STACK tests run only when the ticket owner asks for them**, and then
   only in an approved integration environment when the infrastructure is available. They are
   never a default step and never run "just in case".

### Real-data safety (unchanged and non-negotiable)

9. **Read-only, always.**
   - Allowed: `find`, `aggregate` (no `$out` / `$merge`), `count`, `explain`, SQL `SELECT`.
   - Never call a save path (`save`, `saveAll`, `update*`, Mark Reviewed, release, …) against UAT
     or PROD. Writes are covered by MOCKED or LOCAL-INTEGRATION tests.
10. **Data-correction scripts are never executed.** Write them up for approval.
11. **Never fuzz or load-test a live instance.** Use a throwaway instance for that.
12. **PROD access needs an explicit go-ahead from the ticket owner**, recorded in the chat or
    ticket. Use UAT first when UAT has the data.
13. **Use the workspace's read-only database servers; credentials stay out of code, logs and chat.**
    - First choice: the read-only MCP servers in `lths-mgmt/.mcp.json`. Database names are in
      `lths-mgmt/workspace/architecture/datastore-inventory.md`.
    - If they are not connected, **stop and say so**, as `prod-incident` does: the user may need the
      right VPN. Never substitute another environment (e.g. Canary for Aster).
    - Terminal fallback only when the user **explicitly approves it in this conversation**:
      copy the connection string from that server's `.mcp.json` entry into a scratch file with mode
      `600`.
    - Pass them only as an environment variable (`ASTER_URI=…`).
    - Never print them; redact as `mongodb://<user>:<pw>@…`.
    - Delete the scratch file at the end.
14. **No PHI/PII leaves the database unmasked.**
    - Print ids and counts only.
    - Masked fixtures replace patient name, MPI, age, gender, location and contact fields.
    - Staff names: at most the first 3 characters + `***`.
15. **Never export unrestricted production data.** Extract only the records a scenario needs.

### Scope and evidence

16. **Test the component you changed and its relevant regressions.** Do not pull in or "fix"
    unrelated specs that are already broken.
17. **Prove a failure is pre-existing** before calling it unrelated: run the same test on the
    unmodified base branch (`git archive origin/<branch> <path>`).
18. **Test every branch you will raise an MR from** (V2-QA, and the development cherry-pick).
19. **Compare with an independent count** computed a different way, over a **fixed window**
    (`from` / `to` epoch millis) shared by the ground truth and the service run.
20. **Separate server time from network time** (`explain('executionStats')`, `$bsonSize`) before
    calling anything slow.
21. **Tag every claim** as VERIFIED, INFERRED or UNVERIFIED.

---

## 2. Execution modes

Every test case carries exactly one mode.

| Mode | What runs | Data | Proves | Does **not** prove |
|---|---|---|---|---|
| **MOCKED** | One class, dependencies mocked (Mockito / jasmine spies) | In-test objects | The unit's logic and calls | Real queries, real wiring |
| **FIXTURE-BASED** | Unit or component fed saved sanitized data | JSON / CSV / BSON fixture | Behaviour on realistic shapes | That live data looks like the fixture today |
| **LOCAL-INTEGRATION** | Real dependency on the machine (throwaway `mongod`, Testcontainers, MockMvc slice, the required `@SpringBootTest` context load) | Synthetic or sanitized | Real query / HTTP / persistence semantics | Behaviour at real volume or with real data |
| **DEV-READ-ONLY** / **V2QA-READ-ONLY** | Changed code against the development (canary) or V2-QA database, reads only | Live DEV / V2-QA | The change works on that environment's data and config | Writes; other environments |
| **UAT-READ-ONLY** | Real service code against UAT, reads only | Live UAT | Correctness on real UAT data | Anything about writes; PROD shape |
| **PROD-READ-ONLY** | Real service code against PROD, approved, targeted, reads only | Live PROD | Correctness and performance on real PROD data | Writes; the UI-to-BE connection |
| **FULL-STACK** (E2E, Playwright) | UI and backend connected. **On request only** | Approved integration environment | The actual connection end to end | n/a |

---

## 2b. Types of testing

Cover every type the change touches. Each test-matrix row (§9) names its **type** and its
**mode**. "Real data" means a read-only run on an environment (§7 / §7b).

| Type | What it checks | Backend example | UI example | Real-data example |
|---|---|---|---|---|
| **Positive** | Valid input gives the expected result | CBC with 16 parameters → 1 test, 16 parameters | Encounter row lists its tests | A busy doctor's 7-day page matches the independent count |
| **Negative** | Invalid / unauthorized / impossible input is rejected or handled | Unknown `resultId` → 404, no write | API error → toast, grid not cleared wrongly | A doctor id with no orders → 0 rows, no error |
| **Boundary** | Limits and edges of ranges | Page 0 / last page; size 1; window start = end | Exactly 1 vs 2 tests switches Mark Reviewed / Mark All | Window edge: a result exactly at `from` / `to` |
| **Edge / corner** | Rare but legal combinations | Result with no `scheduleId`; two doctors' tests on one sample tube | Row whose last test is reviewed while the dialog is open | The max-parameter test (e.g. 39) on real data |
| **Null / missing fields** | Absent or null data does not break logic | `encounterId` null → grouped by sample | Missing `orderSeq` sorts last, not crash | Count nulls in join / group fields per environment |
| **Business rules** | Domain rules and configuration | Review rule `No_Review` vs `Co_Sign` changes the statuses shown | Permission / role decides which buttons render | The rule actually configured per environment |
| **Regression** | What worked before still works | Full suite; Micro / Histo / Cyto pipelines unchanged | Feature-folder specs; older response shape still maps | Old vs new code on the same data: only the intended differences (§7b) |
| **Data integrity** | Nothing is lost, duplicated or double-counted | Sum of parameters across tests = raw rows | No duplicate rows after paging | Encounters unique; tests unique across pages |
| **Calculation / aggregation** | Totals, groupings, derived values | `testCount`, `parameterCount`, latest `resultedOn` | Totals and labels shown | Totals vs independent count |
| **Contract / compatibility** | API shape agreed by producer and consumer; backward compatibility | DTO fields, nullability, enums | UI handles new and older shapes | Captured response validates against the schema |
| **Error handling** | Failures are reported and recoverable | Exception path returns the right status, no partial write | Spinner cleared, message shown | n/a (no writes on real data) |
| **Idempotency / concurrency** | Repeating or racing does not corrupt | Re-marking reviewed is a no-op; optimistic lock respected | Double click does not double-submit | n/a |
| **Security / permission** | Only the right user sees or acts on data | Doctor filter cannot be bypassed by params | Buttons hidden without permission | 0 rows of another doctor on real data |
| **Performance** | Fast enough at real volume | Index used; no per-row collection scan | No heavy re-render per row | Server time + payload on each environment (§7 step 5) |
| **Accessibility / responsive** | Usable by keyboard and screen reader, at all widths | n/a | Labels, focus order, table at narrow widths | n/a |
| **Feature toggle (ON / OFF)** | With a toggle, both states behave as specified, and OFF changes nothing (`CODING_STANDARDS.md`) | Tests for both states; context load with OFF and ON | Both UI states, if the UI reads the toggle | Toggle state actually configured per environment |
| **Smoke** (after deploy) | The feature opens and returns data | Health + one read call | Screen loads with data | One read-only call on the deployed environment |
| **E2E / browser** (Playwright) | Real browser flow | n/a | **Only on request** | **Only on request** |

---

## 3. Test data and fixtures

### 3.1 Three kinds of test data

| Kind | Source | Use for | Lives in Git? |
|---|---|---|---|
| **A. Synthetic** | Written by hand or generated | Positive, negative, boundary, edge, invalid records | Yes |
| **B. DB-extracted sample** | Read-only extract of only the records a scenario needs, **with** their dependent records (e.g. `lab_result` + its `collected_sample` + the matching order schedule), masked | Reproducing a real scenario locally (LOCAL-INTEGRATION) | **No**, unless sanitized and approved as a safe synthetic asset |
| **C. API response fixture** | Sanitized real UAT/PROD response, captured where authorized | The **same** file drives BE verification and UI component tests | **No**, unless sanitized and approved |

API response fixtures keep the real structure: nested objects, `null` fields, empty collections,
status values and pagination metadata (`totalElements`, page size). Do not "clean up" a fixture
in ways that hide real shapes.

### 3.2 Fixture metadata (mandatory)

Each fixture has a sidecar `<fixture>.meta.json`, or a header block for CSV:

```json
{
  "fixtureId": "lab-results-review-encounter-page-01",
  "sourceEnvironment": "ASTER PROD (read-only)",
  "captureDate": "2026-12-09",
  "sourceServiceApi": "lis-service GET /lis/doctor-review/results",
  "schemaOrApiVersion": "DoctorReviewLabResultDTO (encounter rows, tests[], parameters[]) @ #55961",
  "maskingStatus": "MASKED: patientName, patientMpi, age, gender, patientLocation",
  "scenarioCovered": "Doctor 1753, 7-day window, multi-test encounters incl. CBC (16 params)",
  "relatedTestCases": ["UI-55961-01..04", "BE-55961-07"]
}
```

### 3.3 Where fixtures live

| Status | Location |
|---|---|
| Temporary real-data fixture (kinds B and C) | Session scratchpad only. **Never `git add`.** Deleted at the end. |
| Sanitized **and** approved as safe | **No repo has a shared fixtures folder yet.** Until the team agrees one, keep it next to the test that uses it: backend `src/test/resources/<test package path>/`, UI next to the `.spec.ts`. Always with its `.meta.json` |
| Synthetic (kind A) | Next to the tests that use them |

### 3.4 Capturing a masked API fixture

Capture it from the PROD-READ-ONLY run (§7). Replace the PHI fields before the file is written,
never after:

```java
r.setPatientName("PATIENT-" + i); r.setPatientMpi("MPI-" + i);
r.setAge(null); r.setGender(null); r.setPatientLocation(null);
new ObjectMapper().findAndRegisterModules().writeValue(new File(System.getenv("FIXTURE_OUT")), body);
```

---

## 4. Backend, independently

Angular is not started. The full Spring Boot application is not started unless a slice cannot
cover the case.

### 4.1 Tools, smallest first

| Need | Tool | Mode |
|---|---|---|
| Service / pipeline logic | JUnit 5 + Mockito; capture the `Aggregation` and assert its stages | MOCKED |
| Request / response shape | JSON fixtures loaded in tests | FIXTURE-BASED |
| Controller HTTP, validation, status codes | `@WebMvcTest` + MockMvc (service mocked) | MOCKED |
| Repository / query semantics | `@DataMongoTest`, or a **throwaway local `mongod`**, or Testcontainers when RAM allows | LOCAL-INTEGRATION |
| **Full-context load (required)** | `@SpringBootTest` booting the service's real context, toggle OFF and ON (`CODING_STANDARDS.md`) | LOCAL-INTEGRATION |
| Real data | Temporary `Tmp…IT` on a real `MongoTemplate`, URI from env | UAT / PROD-READ-ONLY |

Throwaway local MongoDB without Docker. This uses the embedded-Mongo binary that
flapdoodle caches in `~/.embedmongo/` the first time any build uses it, so it exists only on
machines where that has happened. Otherwise use Testcontainers (needs Docker) or ask for a shared
test database.

```bash
S=<scratchpad>/mongo
tar -xzf ~/.embedmongo/archives/.../archive.tgz -C $S '<dir>/bin/mongod'
$S/<dir>/bin/mongod --dbpath $S/data --port 27991 --bind_ip 127.0.0.1 --fork --logpath $S/mongod.log
# … run tests against mongodb://127.0.0.1:27991 …
mongosh --port 27991 --eval 'db.getSiblingDB("admin").shutdownServer()'
```

### 4.2 Categories to cover (pick the ones the change touches)

Positive · negative · boundary / edge · business rules · null / missing fields · regression ·
aggregation / calculation · API contract · error handling · transaction / rollback ·
concurrency / idempotency · query performance · integration with selected dependencies.

Examples from #55961:
- **Aggregation:** parameters → tests → encounters.
- **Null fields:** a result with no `scheduleId` stays its own test.
- **Idempotency:** a parameter that is already reviewed is not saved again.
- **Contract:** the badge counts tests, not encounters.
- **Performance:** the `$lookup` must use the `_id` index.

### 4.3 Commands

```bash
export JAVA_HOME=$(/usr/libexec/java_home -v 21)
mvn -q -o test -Dtest='DoctorReview*Test' -Dsurefire.failIfNoSpecifiedTests=false   # changed tests
mvn -o test                                                                          # regression: full suite
```

---

## 5. Frontend, independently

Spring Boot is not started. Every API call is mocked with fixtures.

### 5.1 Tools

| Need | Tool | Mode |
|---|---|---|
| Mapping, state, callbacks | Jasmine; construct the component directly with stubs or spies | MOCKED |
| Real response shapes | The §3 API fixture fed through `onResult(...)` / the service | FIXTURE-BASED |
| Template rendering, DI | Angular `TestBed` | MOCKED / FIXTURE-BASED |
| HTTP layer (URL, params, method) | `HttpClientTestingModule` + `HttpTestingController` flushing a fixture | FIXTURE-BASED |
| Real browser behaviour | **Playwright, only when requested**, with `page.route()` serving fixtures | FIXTURE-BASED (browser) |
| Compile-time template check | AOT build | n/a |

### 5.2 Categories to cover

Component unit · positive / negative · form validation · boundary / edge · dropdown /
autocomplete · pagination, sorting, filtering · loading / empty / error states · API response
rendering · user actions and callbacks · permission-based rendering · regression ·
accessibility and responsive behaviour.

Examples from #55961:
- **Callbacks:** Mark All Reviewed sends one call per test.
- **Error state:** a failed review clears that test's spinner.
- **Regression:** a row without `tests` from an older backend still maps.
- **Request:** the doctor id is sent as `orderingDoctorUserId`.

### 5.3 Running a UI library without its host app

Library repos such as `clinical-casesheet` have no `package.json`. Run them in a **throwaway
shell** in the scratchpad:

1. Copy the host app's `angular.json`, `package.json`, `tsconfig*.json`, `karma.conf.js`, `src/`
   and `environments/`.
2. Symlink `node_modules`.
3. Copy the library worktree to `projects/<lib>`.
4. Narrow `projects/<lib>/tsconfig.spec.json` → `include` to your feature's specs.

Never edit the developer's real shell or submodule checkout.

```bash
npx ng test <lib> --watch=false --browsers=ChromeHeadless \
  --include='projects/<lib>/src/module/<feature>/**/*.spec.ts'
npx ng build --configuration=dev     # AOT: grep errors for your feature path only
```

Watch out for shell expansion when generating specs: `$$` inside a bash heredoc becomes the
process id.

---

## 6. Shared BE/UI contract

One sanitized API fixture, three checks:

| Check | Layer | How | Mode |
|---|---|---|---|
| **Producer** | Backend | The service output for the scenario has the fixture's structure and values (assert on the DTO / JSON) | FIXTURE-BASED or PROD-READ-ONLY |
| **Consumer** | Frontend | The **same** file is fed into the component; assert rendering, mapping, actions and states | FIXTURE-BASED |
| **Schema** | Both | Validate the fixture against the API schema: required vs optional fields, nullability, types, enum values (e.g. `resultType ∈ {LAB, MICROBIOLOGY, …}`, `status` ∈ `ResultStatus`) | FIXTURE-BASED |

Schema source (`lths-sandbox/.agent/agents/release-flow/BRANCHING-SOP-BRIEF.md`, "Contract-first + CDC"):
1. The provider's OpenAPI spec in its repo's `contracts/` folder (e.g. `auth-service/contracts/*.openapi.yaml`).
2. Consumer-driven contract (Pact-style) tests in the consumer repo. These run on `development` and
   must pass before the provider ships.
3. If the provider has no `contracts/` yet (lis-service has none today), the change should add the
   OpenAPI spec for the endpoint it changes. If it doesn't, record "no contract" as a gap in the
   report. Do not invent a separate schema format.

When the DTO changes, change the OpenAPI spec (provider) or the CDC test (consumer) in the same MR.

> **Limit:** passing all three checks is strong evidence of compatibility, but **it is not an
> integration test.** The actual connection (gateway, auth, serialization config, CORS, real
> pagination) is only proven FULL-STACK in an approved integration environment. Say so in the
> report.

---

## 7. Read-only real-data verification

Run this after both layers pass independently.

1. **Connect read-only** through the environment's server in `lths-mgmt/.mcp.json` (rule 13). If
   it is not connected, stop and say so. Use the terminal fallback only with explicit approval.
2. **Profile the data the fix depends on** (counts only):
   - volume per tenant;
   - the configured rule (e.g. `doctor_review_rules` → `No_Review`);
   - status distribution;
   - nulls in join / group fields;
   - grouping sizes (average / max);
   - the indexes the query needs;
   - ids that cross services. Example: LIS `orderingPhysician.personId` matched to core
     `customer_user.person_id` showed the UI's `coreUserId` is the right id (VERIFIED).
3. **Independent ground truth.** Take one real subject and a fixed window, and compute the answer
   a different way (plain JS over documents in `mongosh`). Record the old behaviour for the same
   window too.
4. **Real service code, read-only.** A temporary `Tmp…IT.java` on a real `MongoTemplate`, URI from
   the env, no write path. Assert, on every page:
   - totals equal the ground truth;
   - the fix's invariants hold (0 rows of another doctor, unique rows, sort order);
   - a sample cross-check straight against the collection matches.

   Capture a masked API fixture here (§3.4).
   ```bash
   ASTER_URI="$(cat $S/aster_prod.uri)" GT_FROM=<ms> GT_TO=<ms> FIXTURE_OUT=$S/fx.json \
     mvn -q -o test -Dtest='TmpAsterProdReadOnlyIT' -Dsurefire.failIfNoSpecifiedTests=false
   ```
5. **Performance:**
   - time each command with a driver `CommandListener`;
   - capture the exact pipeline and run `explain('executionStats')` on it;
   - measure the payload with `$bsonSize`.

   #55961 finding: server time was 0.3 s, but a page was 1.2 MB of reference-interval config.
   After an inclusion `$project` it was ~200 KB.
6. **UI with the real (masked) response.** A temporary `tmp-<env>.spec.ts` in the throwaway shell
   feeds the fixture through the component (FIXTURE-BASED on PROD-captured data).
7. **Clean up** (§10, last block).

---

## 7b. Will it work when deployed? Changed code vs each environment's data

The same code behaves differently on different data and configuration. Before an MR is merged,
answer for every environment it will reach: **"if this code were deployed here today, what would
users see?"** Do this by running the **changed code** (or the selected changed methods)
**read-only against that environment's database**, next to the **current (base) code** on the
**same data**.

### 7b.1 Which code goes to which environment

| Environment | Code that deploys there | Database to read | Mode |
|---|---|---|---|
| development (canary) | the `…-development` cherry-pick branch | canary DB | DEV-READ-ONLY |
| V2-QA | the V2-QA branch | V2-QA DB | V2QA-READ-ONLY |
| UAT (per customer) | V2-QA branch / release built from it | customer UAT DB | UAT-READ-ONLY |
| PROD (per customer) | V2-QA branch / release built from it | customer PROD DB (approved) | PROD-READ-ONLY |

Read-only servers in `lths-mgmt/.mcp.json`:

| Environment | Postgres | Mongo |
|---|---|---|
| development (Canary) | `canary_pg` | `canary_mongo` |
| V2-QA | `v2qa_pg` | `v2qa_mongo` |
| Aster UAT / PROD | `aster_uat_pg` / `aster_prod_pg` | `aster_uat_mongo` / `aster_prod_mongo` |
| Medvista QA / UAT | `medvista_qa_pg` / `medvista_uat_pg` | `medvista_qa_mongo` / `medvista_uat_mongo` |

- One read-only login reaches every database on a server. Database names (e.g. `Aster_PRODDB` ↔
  core, `LTHS-LIS` ↔ lis-service) are in `workspace/architecture/datastore-inventory.md`.
- **Canary and the Aster VPN cannot be reached at the same time.** Check one environment at a time,
  and record each in the readiness table as you go.
- If a server is not connected, stop and say so (rule 13). If an environment has no data for the
  scenario, say so. Never substitute another environment.

### 7b.2 Method: base vs changed, same data, same window

For each environment:

1. **Profile the environment** (counts only):
   - configured rules (e.g. `doctor_review_rules`);
   - volume in the window;
   - null rates of the fields the change relies on;
   - the indexes the query needs (they may differ per environment);
   - enum / status values actually present.

   Differences here are the usual reason a fix works in one place and not another.
2. **Fix one window and one subject** (same `from` / `to`, same doctor / site / patient id).
3. **Run the base code**, i.e. the method as it is on `origin/<branch>`. Use a `Tmp…IT` built from
   a worktree at the base commit, or a captured copy of the old pipeline.
4. **Run the changed code**, i.e. the same method from the MR branch, on the same window.
5. **Compute the independent ground truth** (§7 step 3) for the same window.
6. **Compare and explain every difference:**

   | Metric | Base code | Changed code | Ground truth | Expected difference? |
   |---|---|---|---|---|
   | Rows on page / total | 24,034 parameter rows (all doctors) | 99 encounters | 99 | Yes: grouping + doctor scope |
   | Tests | n/a | 287 | 287 | Yes |
   | Other doctors' rows | many | 0 | 0 | Yes: the fix |
   | Badge count | <base> | 1,486 tests | <gt> | Yes: per test |
   | Server time / payload | <base> | 0.3 s / ~200 KB | – | No regression |

   Any difference that is **not** the intended change is a regression and blocks the MR.
7. **Check data the changed code newly depends on** exists in that environment, e.g. a field
   that is new, an index, or a configuration row. If it is missing, record it; it is a deploy
   prerequisite.
8. **Selected code only:** when only a few methods changed, call just those methods with the
   real `MongoTemplate` / `JdbcTemplate`. Nothing else is started: no Spring context, no other
   services, no UI.
9. **UI view of the result:** capture the changed code's masked response from that environment as
   a fixture (§3.4). Feed it to the component spec (§5): "this is what users in <env> would see".

### 7b.3 Environment readiness table (goes into the report)

| Environment | Data present | Rule / config | Base vs changed (intended only?) | Ground truth match | Perf | Ready |
|---|---|---|---|---|---|---|
| development | yes / no | … | … | … | … | ✅ / ❌ / n.a. |
| V2-QA | … | … | … | … | … | … |
| UAT <customer> | … | … | … | … | … | … |
| PROD <customer> | … | … | … | … | … | … |

---

## 8. Resource-aware execution order

**Check memory first** and pick the smallest scope that answers the question:

```bash
# macOS: page size is read from vm_stat (16 KB on Apple Silicon, 4 KB on Intel)
vm_stat | awk 'NR==1{ps=$8} /Pages (free|inactive)/ {gsub("\\.","",$NF); s+=$NF} END {print s*ps/1048576 " MB free+inactive"}'
free -m                                                                                      # Linux
```

Rough guide: Karma + ChromeHeadless needs about 2–3 GB, an AOT build of a large shell needs
8–16 GB heap, the full Maven suite about 2 GB. Below about 6 GB free, run only the changed tests
and say so.

| # | Step | Layer | Mode | Run when |
|---|---|---|---|---|
| 1 | Changed backend unit tests | BE | MOCKED / FIXTURE | Always |
| 2 | Backend regression (full suite or affected packages) | BE | MOCKED / FIXTURE | Always before MR |
| 3 | Slices / repository tests | BE | LOCAL-INTEGRATION | Only if query or HTTP semantics changed |
| 4 | **Stop backend processes, release memory** (`pkill -f surefire`, stop any local `mongod`) | – | – | Always |
| 5 | Changed Angular component specs | UI | MOCKED / FIXTURE | Always |
| 6 | Relevant Angular regression specs (feature folder) | UI | MOCKED / FIXTURE | Always before MR |
| 7 | AOT / build validation (§8b) | UI | – | Always before MR |
| 8 | Read-only real-data verification (§7) | BE (+ UI fixture) | UAT / PROD-READ-ONLY | Data-dependent logic, queries, performance |
| 9 | Environment readiness: base vs changed per environment (§7b) | BE (+ UI fixture) | DEV / V2QA / UAT / PROD-READ-ONLY | Every environment the MR will reach |
| 10 | Playwright / E2E / full-stack | BE + UI | FULL-STACK | **Only when requested**, in an approved environment |

Never run a backend build or test and a UI build or test at the same time. Repeat steps 1–7 on
every MR branch.

---

## 8b. Build and test: full or targeted

**Default: full.** Use targeted only when full is impossible (memory, time, or a broken host
build), and say which and why in the report.

| Layer | Full (default) | Targeted (fallback) |
|---|---|---|
| **BE build** | `mvn -o clean verify` (compile + all tests + packaging) | `mvn -o clean compile test-compile` |
| **BE tests** | `mvn -o test`: the whole suite; record run / fail / skip | `mvn -o test -Dtest='<Changed>*Test,<Neighbour>*Test'` |
| **UI build** | AOT build of the host app that ships the library (`ng build --configuration=dev`), or `ng build <lib>` for a publishable library | AOT build, but only errors under the changed path are counted. Pre-existing errors elsewhere are listed and proven on the base branch |
| **UI tests** | All specs of the library / app (`ng test <lib> --watch=false --browsers=ChromeHeadless`) | Changed component's specs + its feature folder (`--include='…/<feature>/**/*.spec.ts'` with `tsconfig.spec.json` narrowed in the throwaway shell) |

Rules:
- Run builds and tests **on every MR branch** (V2-QA and development), one layer at a time.
- A **full** run that fails only on pre-existing failures still counts as full. List them,
  each proven failing on the unmodified base branch (rule 17).
- When a library's full spec run cannot compile because of unrelated broken specs, fall back to
  targeted and say so. Do not fix unrelated specs (rule 16).
- Report the scope next to each count, e.g. `BE full 2,397 / 0 fail`, `UI targeted 46/46 (feature
  folder)`.

---

## 9. Test matrix

One row per test case. Use this shape in the plan, the ticket or a `TEST-CASES` sheet.

The **Category** column uses the types in §2b. Cover positive, negative, boundary, edge,
null / missing, regression and every other type the change touches. Add one row per environment
from §7b.

| ID | Layer | Mode | Category | Scenario | Data (fixture ID / synthetic) | Expected | Result |
|---|---|---|---|---|---|---|---|
| BE-55961-01 | BE | MOCKED | Aggregation | Parameters group into one test per (sample, schedule), named after the ordered test | Synthetic (pipeline capture) | `$group` on `collectedSampleId` + `ifNull(scheduleId,_id)`; name from `matchingSchedule` | PASS |
| BE-55961-02 | BE | MOCKED | Business rule | Doctor filter uses the row's own order | Synthetic | `$match` on `matchingSchedule.orderingPhysician.personId` | PASS |
| BE-55961-03 | BE | MOCKED | Idempotency | Mark Reviewed skips parameters already reviewed | Synthetic | `saveAll` only unreviewed | PASS |
| BE-55961-04 | BE | MOCKED | Null / missing | Result with no `scheduleId` | Synthetic | Own test; only itself marked | PASS |
| BE-55961-05 | BE | MOCKED | Contract | Badge counts tests, not encounters | Synthetic | `countLabTests` = match, group, replaceRoot, count | PASS |
| BE-55961-06 | BE | LOCAL-INTEGRATION | Business rule | Doctor 77's test on the same tube is hidden from doctor 88 | Synthetic in throwaway `mongod` | 88 sees CBC + Glucose only | PASS |
| BE-55961-07 | BE | PROD-READ-ONLY | Regression / aggregation | Doctor 1753, 7 days vs independent count | Live PROD | 99 encounters, 287 tests, 0 other-doctor tests | PASS |
| BE-55961-08 | BE | PROD-READ-ONLY | Performance | Page and count, 7 days and All | Live PROD | Server < 1.5 s; payload ~200 KB | PASS |
| UI-55961-01 | UI | FIXTURE-BASED | API rendering | Masked PROD page → one row per encounter, tests newest first, parameters by `orderSeq` | `lab-results-review-encounter-page-01` | Rows = encounters; ordering holds | PASS |
| UI-55961-02 | UI | MOCKED | User action | Mark All Reviewed | Synthetic | One LAB mark call per test | PASS |
| UI-55961-03 | UI | MOCKED | Error state | Review fails | Synthetic | Test spinner cleared | PASS |
| UI-55961-04 | UI | MOCKED | Regression | Older backend row without `tests` | Synthetic | Maps as a single result | PASS |
| CT-55961-01 | BE+UI | FIXTURE-BASED | Contract | Same fixture: producer shape = consumer input | `lab-results-review-encounter-page-01` | Producer and consumer agree; required fields present, enums valid | PASS (shape). **GAP:** lis-service has no `contracts/` OpenAPI spec |
| BE-55961-09 | BE | MOCKED | Negative | Unknown `resultId` on Mark Reviewed | Synthetic | Not found, nothing saved | PASS |
| BE-55961-10 | BE | MOCKED | Boundary | Page 2 of size 20 | Synthetic | `$skip` 40 after sort | PASS |
| BE-55961-11 | BE | LOCAL-INTEGRATION | Full-context load (`CODING_STANDARDS.md`) | lis-service boots with the change | – | `@SpringBootTest` context loads | **GAP:** lis-service has no `@SpringBootTest` test |
| UI-55961-05 | UI | MOCKED | Boundary | Encounter with exactly 1 vs 2 tests | Synthetic | "Mark Reviewed" vs "Mark All Reviewed" | PASS |
| ENV-55961-PROD | BE | PROD-READ-ONLY | Regression (base vs changed) | Same window, base vs changed vs ground truth | Live Aster PROD | Only intended differences | PASS |
| ENV-55961-V2QA | BE | V2QA-READ-ONLY | Regression (base vs changed) | Same, on V2-QA data | Live V2-QA | Only intended differences | <to run> |
| FS-55961-01 | BE+UI | FULL-STACK | E2E | Grid against the deployed backend (only if requested) | Integration environment | Doctor-only encounter rows | PENDING (QA) |

---

## 10. AI-agent checklist

**Before testing**
- [ ] Listed the changed classes and components, and the layers they belong to.
- [ ] Wrote the test matrix rows with a **mode** and a **type** (§2b) for each: positive, negative,
      boundary, edge, null / missing, regression, plus any other type the change touches.
- [ ] Listed every environment the MR will reach (§7b.1).
- [ ] Playwright / E2E / full-stack **only if requested**.
- [ ] Checked free memory; chose the smallest scope.
- [ ] Did **not** plan to start the full stack or both layers at once.

**Backend (Angular not running)**
- [ ] Changed tests pass (JUnit / Mockito; MockMvc or slices only if needed).
- [ ] Regression suite passes; failures proven pre-existing on the base branch.
- [ ] LOCAL-INTEGRATION only where DB behaviour matters; local `mongod` stopped afterwards.
- [ ] Required full-context load test (`@SpringBootTest`, toggle OFF / ON) present and passing, or
      recorded as a known gap with the reason.
- [ ] Toggle: both states tested, and OFF changes nothing (only when the change adds a toggle).
- [ ] Backend processes stopped before UI work.

**Frontend (Spring Boot not running)**
- [ ] Changed specs pass (Jasmine / Karma; TestBed / HttpTestingController as needed).
- [ ] Feature-folder regression specs pass; unrelated broken specs untouched.
- [ ] Builds and tests **full** where possible, targeted only with a stated reason (§8b): BE
      `mvn clean verify` / full suite; UI AOT build + full or feature-folder specs.
- [ ] AOT build has no errors in the changed path.
- [ ] Playwright only if requested, with fixtures via `page.route()`.

**Contract**
- [ ] One sanitized fixture used by BE (producer) and UI (consumer).
- [ ] Fixture validated against the provider's `contracts/*.openapi.yaml`; CDC test updated in the consumer
      repo where one exists. Otherwise "no contract" is recorded as a gap.
- [ ] Report says contract ≠ integration.

**Real data (only after both layers pass)**
- [ ] PROD go-ahead recorded; UAT used first where possible.
- [ ] URI in a `600` scratch file, passed by env var, never printed.
- [ ] Data profiled; independent ground truth over a fixed window.
- [ ] Real service code run read-only; totals and invariants match.
- [ ] Server time and payload measured separately.
- [ ] Captured fixtures masked before write; metadata filled in.

**Environment readiness (§7b)**
- [ ] For each environment: profiled rules, volume, nulls, indexes.
- [ ] Base code vs changed code vs ground truth on the same window; every difference explained.
- [ ] Data / config the change newly needs is present, or listed as a deploy prerequisite.
- [ ] Readiness table filled in.

**Every MR branch**
- [ ] Steps above rerun on V2-QA and on the development cherry-pick.

**Clean up**
```bash
rm -f $S/*.uri $S/*fixture*.json $S/pipe*.json $S/q*.js
find src/test -name 'Tmp*IT.java' -print -delete; rm -f target/surefire-reports/*Tmp*
find <shell>/projects/<lib>/src -name 'tmp-*.spec.ts' -print -delete
mongosh --port 27991 --eval 'db.getSiblingDB("admin").shutdownServer()'    # if started
git status --short     # only intended changes; no Tmp*, no fixtures with real data
```

---

## 11. Final report template

This block is the **Self-Test Evidence** that `lths-mgmt/.agent/skills/fix-plan` asks for after the
build. Its counts and commands also fill the "Before / After" test lines of the MR body that
`release-flow` writes.

Post this in the ticket or MR. Every line says its layer and mode.

```markdown
### Testing — #<id>

**Scope:** <changed classes / components>. Full stack not started; BE and UI tested independently.

| Layer | Mode | What | Branch | Result |
|---|---|---|---|---|
| BE | MOCKED | Changed tests (<classes>) | V2-QA / development | <n> pass, 0 fail |
| BE | MOCKED/FIXTURE | Full suite | V2-QA / development | <n> / <n>, 0 fail |
| BE | LOCAL-INTEGRATION | <throwaway mongod / slice> | V2-QA | <result> |
| UI | MOCKED/FIXTURE | <component> specs | V2-QA / development | <n>/<n> |
| UI | – | AOT build | V2-QA | 0 errors in <path> |
| BE+UI | FIXTURE-BASED | Contract on <fixture-id> (producer, consumer, schema) | – | <result> |
| BE | UAT/PROD-READ-ONLY | <subject>, <window> vs independent count | – | <metric: expected = actual> |
| BE | PROD-READ-ONLY | Performance | – | server <x> s, payload <y> KB |
| BE+UI | FULL-STACK / E2E | <environment> (only if requested) | – | <done / not requested / PENDING (QA)> |

**Build / test scope:** BE <full | targeted: reason> · UI <full | targeted: reason>.

**Standards:** full-context load <test name: pass | gap: reason> · toggle OFF/ON <n/a | pass> ·
contract <OpenAPI / CDC updated | no contract: gap>.

**Types covered:** positive · negative · boundary · edge · null / missing · regression · <others>.

**Environment readiness (changed code vs each environment's data):**

| Environment | Data present | Rule / config | Base vs changed: only intended differences? | Ground truth match | Perf | Ready |
|---|---|---|---|---|---|---|
| development | | | | | | |
| V2-QA | | | | | | |
| UAT <customer> | | | | | | |
| PROD <customer> | | | | | | |

**Pre-existing failures** (proven on unmodified base): <list or "none">.
**Fixtures:** <ids>, masking: <fields>, stored: <scratch, deleted | approved path>.
**Not verified:** <e.g. FULL-STACK on UAT; Micro / Histo / Cyto on PROD — no data>.
**Claims:** VERIFIED: … · INFERRED: … · UNVERIFIED: …
```
