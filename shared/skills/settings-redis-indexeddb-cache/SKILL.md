---
name: settings-redis-indexeddb-cache
description: "Applies the two-tier Redis + IndexedDB cache for Settings-driven data (mandatory fields, component, speciality and role access): Redis holds a dirty-check timestamp, IndexedDB holds the data. Use when onboarding a new settings domain onto the cache, migrating a screen to it, or debugging a stale or wrong cached settings value."
metadata:
  scope: frontend-backend-cache-architecture
  stack: "angular, indexeddb, spring-boot, redis, mongodb"
---

# Settings Redis + IndexedDB Cache Architecture Skill

> The institutional standard for adding a new settings domain to — or migrating an existing screen
> onto — the two-tier cache/sync architecture that backs mandatory-field and component-visibility
> settings across this platform. Read this document top to bottom before touching any file in
> Section 12; it is written so a developer or agent with **zero prior context** on this codebase
> can complete the migration correctly and verify it, without re-deriving the architecture from
> scratch.

---


> **Where the frontend lives (since 2026-12-14).** The app-wide cache code is in the private npm
> package `@lifetrenz/core-ui-lib` (repo `ui/ui-library/core-ui-lib`, `src/lib/...`), exported from its
> `src/public-api.ts`. Apps import it from `@lifetrenz/core-ui-lib`, never from an app's own `src/app/base` copy.
> Module screens live in their shell app (`ui/<app>/src/app/<module>`), not in `projects/<module>`.
> core-ui-lib is a published package: a change there needs a new version and a re-pin in each app, so
> change it only when the shared cache itself must change. A new settings domain normally needs only
> its registry entry and type constant there; screen migrations stay in the shell app.

## SECTION 1 — SKILL IDENTITY

This skill exists because the platform has many "settings" domains (clinical-component mandatory
fields + speciality/role/user access, and — as of this writing — nurse settings not yet onboarded,
plus whatever comes next) that are:

- Read far more often than they're written (every patient-facing clinical screen reads them on
  every load; they only change when an admin edits a settings screen).
- Expensive to re-fetch on every screen load if done naively (a full component tree, or a full
  settings document set, on every single patient-banner render).
- Needed **identically** by two very different kinds of consumers: the settings-module admin
  screens that *edit* them, and the patient-facing clinical screens (inpatient, OPD, ER, daycare,
  casesheet) that *enforce* them (mandatory fields, hide/show components).

The architecture in this document makes both kinds of consumer share **one** cache, populated
**once**, invalidated correctly on save, with a documented, minimal-diff path to migrate a screen
onto it and a documented path to onboard an entirely new settings domain (a new backend
service/collection) that has never used this pattern before.

### Origin / worked example

This pattern was designed, built, and live-verified (real login, real browser, real backend, real
Redis, real MongoDB — `http://localhost:4440/`, never canary) for the **Customize Consult
Screen / mandatory-component** feature family:
- Backend: `user-management-service`, `ClinicalComponent` MongoDB collection.
- Frontend consumers: 8 settings-module screens (4 customize + 4 mandatory, OP/IP/ER/DC) plus 4
  patient-facing screens (inpatient clinical-station, ER patient-banner, OPD consult-q,
  daycare-clinical patient-banner).

Every file path in Section 12 is real, already built, and already working — read them as the
concrete reference implementation, not a hypothetical example.

---

## SECTION 2 — CORE OBJECTIVE

Every settings domain onboarded under this skill must achieve:

1. **Fetch once per real change, not once per screen load.** A screen asks "has anything changed
   since I last synced?" — if not, zero payload comes back and the screen uses its local
   IndexedDB copy. If so, the full fresh data comes back in the same response.
2. **Save invalidates immediately, without a second round trip.** A save's own response already
   contains the fresh data — the cache is updated directly from it, so the very next fetch
   (anywhere, by anyone) is already correct. No "save, then re-fetch to confirm" pattern.
3. **Cold start never breaks.** First deploy of a new domain onto this pattern, Redis has no mark
   for it yet — this must fall through to a live database read exactly once and then work
   correctly forever after, never error, never serve empty/wrong data.
4. **One cache, shared by every consumer of that domain's data.** A settings-module admin screen's
   save and a patient-facing clinical screen's read converge on the same IndexedDB record — the
   architecture is not "one cache per screen."
5. **Generic and additive.** Onboarding domain N+1 must not require touching domain 1..N's code —
   it is a new cache key, a new registry entry, a new pair of backend/frontend files at most.
6. **Zero behavior change for callers.** Every consuming screen's existing `ApiCallBack`
   contract, result shape, and `switch (type)` handling stays identical after migration — the
   screen cannot tell whether its data came from cache or network.

> **A settings domain that isn't onboarded correctly is worse than one left un-cached.** A stale
> mandatory-field check that lets a required clinical field go unfilled, or a component-visibility
> check that hides something a role should see, is a patient-safety and compliance issue — not a
> performance nit. When in doubt about correctness, fetch live; never guess.

---

## SECTION 3 — ARCHITECTURE OVERVIEW

Two tiers, each with a specific and different job. Neither is ever the sole source of truth —
MongoDB (or whatever the domain's real database is) always is.

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Browser (per client, per origin)                                       │
│                                                                          │
│  SettingsCacheDB (IndexedDB)                                            │
│    — one shared object store, "settingsCache", keyed by cacheKey        │
│    — holds the ACTUAL DATA + lastSyncAt per settings domain             │
│    — survives page reloads; this is what avoids re-fetching             │
│                                                                          │
│  ClinicalSettingsCacheService (or your domain's equivalent)             │
│    — the ONLY thing screens call; drop-in ApiCallBack-compatible        │
│    — reads SettingsCacheDB, sends lastSyncAt to the sync endpoint,      │
│      writes the fresh data + lastSyncAt back on a change                │
│                                                                          │
│  AppSettingsCacheBootstrap                                              │
│    — fires once at login, warms every registered domain's cache         │
│    — so the FIRST screen that needs the data already has a hit          │
└─────────────────────────────────────────────────────────────────────────┘
                              │  GET .../sync?lastSyncAt=<ISO-8601>
                              ▼
┌─────────────────────────────────────────────────────────────────────────┐
│  Backend service owning this settings domain                            │
│                                                                          │
│  Redis (accelerator ONLY — never the correctness gate)                  │
│    — one well-known key per domain, holds ONLY a last-changed Instant   │
│    — TTL'd; a cache miss (empty) is treated as "definitely changed"     │
│    — fails open: any Redis error/timeout → treat as changed, hit Mongo  │
│                                                                          │
│  Sync endpoint (GET .../sync?lastSyncAt=)                               │
│    — compares Redis's last-changed Instant to the caller's lastSyncAt   │
│    — unchanged → {changed:false} — NO payload, NO Mongo read            │
│    — changed / cold  → live Mongo read, mark Redis if it was empty,     │
│      return {changed:true, data, lastSyncAt}                            │
│                                                                          │
│  Every save endpoint for this domain funnels through one or two         │
│  low-level write primitives — THAT is where Redis gets marked, once,    │
│  so every save invalidates the cache without editing N save endpoints   │
│                                                                          │
│  MongoDB (or the domain's real datastore) — always the source of truth  │
└─────────────────────────────────────────────────────────────────────────┘
```

### Why Redis holds only a timestamp, never the data

Redis here is a **dirty-check accelerator**, not a data cache. It answers exactly one question:
"has anything changed since time T?" — a single `Instant` per domain key. This means:
- Redis being wiped, restarted, or down never causes wrong data — worst case, everyone falls
  through to Mongo until it's warm again (fail-open).
- The actual payload only ever needs to be fully correct in one place: the live database read.
- IndexedDB (not Redis) is what actually avoids the network round trip on the client.

### Why IndexedDB, not `localStorage` or an in-memory service singleton

- Survives full page reloads (a settings screen navigated away and back should not re-fetch).
- Large enough for a full settings tree without `localStorage`'s ~5MB practical ceiling.
- Already the established pattern in this codebase for *this* lineage of caches
  (`ConfigMenuService`/`UIThemesDB`, `SettingsCacheDB` itself) — raw `window.indexedDB.open(...)`,
  no wrapper library, by convention. **Correction (verified 2026-10-13 against source):**
  `AccessRightsCacheService` is NOT an example of this — it imports `openDB`/`IDBPDatabase` from
  the `idb` wrapper library (`access-rights-cache.service.ts:2`), the one exception to the
  raw-`indexedDB` convention in this codebase. Do not cite it as supporting evidence for "no
  wrapper library"; it is a separate, older caching subsystem (menu/button access rights) that
  predates this convention — see `shared/standards/frontend/app-shell-menu-config-cache.md`.

---

## SECTION 4 — BACKEND PATTERN (Spring Boot / Java)

Moved to [references/backend-pattern.md](references/backend-pattern.md).

## SECTION 5 — FRONTEND PATTERN (Angular)

Moved to [references/frontend-pattern.md](references/frontend-pattern.md).

## SECTION 6 — STEP-BY-STEP: ONBOARDING A NEW SETTINGS DOMAIN

Concrete checklist for taking a settings domain that has never used this pattern (e.g. "nurse
settings" / `ipd-clinical/settings` on ipd-clinical-service, the next deferred item as of this
writing) through the full pipeline.

### Backend

1. **Confirm the owning service has Redis wired at all.** Check `application.yml`/config for a
   Redis connection, and whether a `ScopeCacheService`-shaped bean already exists. If not, this is
   real, separate infrastructure work before anything below — do not assume it's there.
2. **Find the domain's existing "get everything" method/endpoint.** This is what your new sync
   method will call on a cache miss — you are not rewriting it, only wrapping it.
3. **Find every save endpoint for this domain**, and the low-level write primitive(s) they funnel
   through (if any). Add the Redis mark call there (Section 4.3). If there's no shared primitive,
   add the mark call to every save endpoint individually — audit this carefully.
4. **Add the sync response DTO, service method, and controller endpoint** (Sections 4.4–4.6),
   using your domain's own well-known Redis key (not `"GLOBAL","ALL","TREE"` — that one belongs to
   the clinical-component tree).
5. **Verify with `curl` directly against the backend**, bypassing the frontend entirely, before
   touching any Angular code:
   - No `lastSyncAt` → `changed:true`, full data, a real `lastSyncAt` back.
   - Immediately repeat with that exact `lastSyncAt` → `changed:false`, `data:null`.
   - Trigger a real save, then repeat the sync call → `changed:true` again, fresh data.

### Frontend

6. **Add constants**: a `SettingsCacheServiceType` entry for the owning service, a
   `SettingsCacheType` entry for the payload, a new endpoint constant in `common-api-constant.ts`
   (core-ui-lib's `src/lib/base/api/common-api-constant.ts`, or the shell app's own API-constant file
   when the endpoint is used by that app only).
7. **Write the consuming service** (Section 5.3), matching the EXACT `type` constant and result
   shape the domain's existing consumers already expect — read their current `onResult`/`case`
   handling first.
8. **Wrap the domain's save method(s)** with the cache-refresh helper (Section 5.4) if their
   responses already carry fresh full data.
9. **Register the domain in `AppSettingsCacheBootstrap`'s registry** (Section 5.5).
10. **Migrate consumers one at a time** (Section 8), each live-verified, before moving to the next
    — never batch-migrate every consumer in one untested pass.

---

## SECTION 7 — KEY NAMING & SCOPING CONVENTIONS

- **Redis key**: short string tuple, distinct from any per-scope keys the service already has for
  this or other domains. `"GLOBAL"` in the first position signals "whole-domain," not "one slice."
- **`cacheKey` (IndexedDB)**: one unique string per logical settings domain from the CLIENT's
  perspective. If the same domain is genuinely global (one config for the whole system/customer),
  one flat key is correct (as with the clinical-component tree). **Before assuming a new domain is
  global**, check: does the backend's "get everything" method filter by customerBusinessId, siteId,
  or any tenant/site identifier? If yes, your `cacheKey` (and possibly your Redis key) must be
  composed to include that scope (e.g. `NURSE_SETTINGS:${customerBusinessId}`), or two different
  tenants/sites sharing one browser profile will silently see each other's cached settings.
  **This was explicitly checked for the clinical-component tree** (confirmed the active backend
  method has zero tenant filtering — a pre-existing, intentional global design, not an oversight)
  before relying on a single flat key; do not skip this check for a new domain and assume the same
  is true.
- **`service` metadata field**: always a `SettingsCacheServiceType` constant, never a raw string —
  this is what lets the Cache Management debug panel and future tooling group cached records by
  owning backend.

---

## SECTION 8 — MIGRATING AN EXISTING CONSUMER SCREEN

For each screen/component currently calling a domain's old plain "get everything" API directly:

1. **Grep for every usage of the old service/method in that exact file** before touching anything
   — e.g. `grep -n "oldService\." thefile.ts`. Count the occurrences.
2. **If the old service is used for ONLY this one call in this file**: replace the constructor
   injection outright with the new consuming service, remove the old import. Clean swap.
3. **If the old service is ALSO used for other, unrelated things in this file** (very common — the
   old service classes in this codebase tend to be large, multi-purpose grab-bags): **add** the
   new consuming service alongside the old one; do not remove the old injection. Only swap the one
   call site for this domain's data.
4. **Swap the one call site**, keeping the exact same `onResult`/`case` handling downstream
   untouched — if you find yourself needing to change that handling, you've picked the wrong
   result shape in the new service (go back to Section 5.3).
5. **Compile and live-verify this ONE screen** (Section 9) before moving to the next consumer.
   Never batch multiple untested screen migrations into one commit.
6. **Check the template (`.html`) too**, not just the `.ts` file — a component can compile clean
   while its template still references something the swap removed elsewhere.

### On shared services with unknown blast radius

Before removing or modifying an old service class's method used by a screen, check how many OTHER,
unrelated files reference that same service class for OTHER methods — a broad grep, not a guess.
If a shared service (e.g. `UmsBaseService`-shaped grab-bags in this codebase) is used across dozens
of files for many purposes, scope your change to the ONE domain-specific method; do not refactor
or "clean up" the shared service's other responsibilities as part of this migration.

---

## SECTION 9 — TESTING & VERIFICATION CHECKLIST

Moved to [references/testing-and-verification.md](references/testing-and-verification.md).

## SECTION 10 — KNOWN PITFALLS & GOTCHAS (learned the hard way this session)

Moved to [references/pitfalls.md](references/pitfalls.md).

## SECTION 11 — STRICT DO-NOT RULES

- ❌ **Do not treat an empty/absent Redis mark as "unchanged."** Absence always means "changed,
  read live" — this is the cold-start guarantee. Getting this backwards breaks every first-deploy
  and every Redis flush.
- ❌ **Do not build a second IndexedDB database or object store for a new settings domain.** Reuse
  `SettingsCacheDB`'s single `settingsCache` store with a new `cacheKey`.
- ❌ **Do not build a second Redis wrapper class per domain** if a `ScopeCacheService`-shaped bean
  already exists for the owning backend service — reuse it.
- ❌ **Do not change the result shape or `type` constant a migrated screen's `onResult` receives.**
  The whole point of the consuming-service pattern is a zero-diff swap for callers.
- ❌ **Do not remove or repurpose a domain's old plain "get everything" endpoint** when adding the
  new sync endpoint — other, not-yet-migrated consumers, and the new consuming service's own
  `onError` fallback, both depend on it still existing.
- ❌ **Do not batch-migrate multiple consumer screens in one untested pass.** One at a time, each
  live-verified (Section 8, Section 9), even when the edit itself is mechanically identical across
  screens.
- ❌ **Do not assume a new settings domain is global (unscoped) without checking** whether its
  backend "get everything" method filters by tenant/site — see Section 7.
- ❌ **Do not "fix" or refactor a shared, multi-purpose old service class's unrelated
  responsibilities** while migrating one method off it. Scope the change to exactly the one method
  this migration concerns.
- ❌ **Do not silently paper over an Angular DI failure** by typing a constructor parameter `any`
  when the underlying class still needs to be a real injectable token. Convert to a non-DI plain
  field instead, and say so explicitly in the change.
- ❌ **Do not leave temporary compile-unblocking edits (`// TEMP: ... revert`) uncommitted and
  un-reverted** past the testing session that needed them — check for and clean these up before
  considering related work done; they are easy to forget and were found still lingering from an
  earlier, unrelated session during this very work.

---

## SECTION 12 — REFERENCE FILE INDEX (real, working implementation)

Moved to [references/reference-files.md](references/reference-files.md).

## SECTION 13 — AGENT INTEGRATION RULES

### Loading

Any agent or developer given a task matching any of the following MUST load this skill first:
- "Onboard settings domain X onto the settings cache."
- "Migrate screen/component Y off its direct API call onto the cached settings service."
- "Why is this settings/mandatory-field/component-visibility data stale (or wrong) on screen Z?"
- Any task touching `SettingsCacheDB`, `AppSettingsCacheBootstrap`,
  `ClinicalSettingsCacheService` (or a sibling consuming service built under this pattern), or the
  backend `.../sync` endpoint family.

### Precedence

1. **Correctness of mandatory-field / component-visibility data** wins over cache-hit-rate — when
   genuinely unsure whether cached data is fresh, fetch live.
2. **Zero-diff for existing callers** (Section 5.3/5.4's contract) wins over any temptation to
   "clean up" a consuming screen's existing `onResult` handling while migrating it.
3. **This skill's patterns** win over inventing a new cache mechanism for a new domain — reuse
   `SettingsCacheDB` / `ScopeCacheService` / the bootstrap registry.
4. **Explicit user instructions in the current task** win over everything when unambiguous —
   e.g. an explicit decision to scope a domain per-tenant even where this document's default
   reasoning (Section 7) would suggest checking first.

### Reporting back

When an agent completes work under this skill, report:
- Which existing files were reused vs. which new files were created, and why creation was
  justified (a genuinely new domain/service, not a copy-paste of an existing one).
- Cold-start, cache-hit, and save-invalidation behavior, each **live-verified**, not asserted from
  reading code.
- Whether the domain is tenant/site-scoped or genuinely global, and how that was confirmed (which
  backend method was read, what filtering — or lack of it — was found).
- Any pre-existing, unrelated issues surfaced during compile/test (Section 10) — named explicitly
  as pre-existing, with evidence, never silently worked around without disclosure.

## Related

- Standard: `shared/standards/frontend/app-shell-menu-config-cache.md`.
- `testing-fixes`: the test pass this skill's checks run inside (`shared/playbooks/testing-playbook.md`).
