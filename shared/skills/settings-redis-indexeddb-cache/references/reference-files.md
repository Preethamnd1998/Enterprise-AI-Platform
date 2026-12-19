# Reference file index

Part of the `settings-redis-indexeddb-cache` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [SECTION 12 — REFERENCE FILE INDEX (real, working implementation)](#section-12-reference-file-index-real-working-implementation)

## SECTION 12 — REFERENCE FILE INDEX (real, working implementation)

Read these directly as the concrete worked example — they are the actual, live, tested code this
skill document is describing, not illustrative pseudocode.

**Backend** (`user-management-service`):
- `src/main/java/.../service/ScopeCacheService.java` — the Redis wrapper.
- `src/main/java/.../service/impl/ClinicalComponentServiceImpl.java` — `casWrite()` /
  `casWriteMulti()` (the mark choke points), `getFullTreeSync()` (the sync method).
- `src/main/java/.../dto/FullTreeSyncResponse.java` — the sync response DTO.
- `src/main/java/.../service/ClinicalComponentService.java` — interface method declaration.
- `src/main/java/.../controller/UserMgmtController.java` — `GET /clinical/components/sync`.

**Frontend** (`@lifetrenz/core-ui-lib`, app-wide; repo `ui/ui-library/core-ui-lib`, all exported from
`src/public-api.ts`):
- `src/lib/base/service/settings-cache-db.ts` — `SettingsCacheDB`.
- `src/lib/base/api/settings-cache-type-constant.ts` — `SettingsCacheServiceType` / `SettingsCacheType`.
- `src/lib/base/api/common-api-constant.ts` — `CLINICAL_COMPONENT_TREE_SYNC_GET` constant.
- `src/lib/base/service/clinical-settings-cache.service.ts` — the consuming service.
- `src/lib/base/service/app-settings-cache-bootstrap.service.ts` — the login-time warm registry.
- `src/lib/base/service/app.service.ts` — where the bootstrap is actually invoked
  (`onResult()`'s `UM_USER_PROFILE_` case, `this.appSettingsCacheBootstrap.init()` right after
  `autoCheckAndClearAccessRightsCache()`).
- Also there: `access-rights-cache.service.ts`, `ipd-settings-cache.service.ts`,
  `clinical-component-effective-cache.service.ts`.
- `src/lib/layout/app.topbar.component.ts` / `.html` — the Cache Management debug panel
  (`loadIndexedDBList()`, `checkSettingsCacheSync()`).

**Frontend** (settings screens, shell app `ui/settings`):
- `src/app/settings/data/master/service/user-management/user-management.service.ts` —
  `getClinicalComponents()` (settings-module's own copy of the read-cache pattern, shares the same
  `cacheKey` as the core `ClinicalSettingsCacheService`) and `wrapSaveCallbackForCacheRefresh()`
  (the save-response cache-refresh pattern, Section 5.4).

**Frontend** (migrated patient-facing consumers — the concrete "how to migrate a screen" examples):
- er-clinical: `src/app/emergency/modules/encounter-summary/patient-banner.component.ts`
- opd-clinical: `src/app/opd-clinical/module/consult/consult-q/consult-q.component.ts`
- er-clinical: `src/app/emergency/modules/Discharge/Discharge-Planning/Discharge-Planning/Discharge-Planning.component.ts`
- The old inpatient `clinical-station` and daycare `in-patient/patient-banner` examples were not
  carried into the ipd-clinical and daycare shells (checked 2026-12-19).
- Maintenance, daycare and ipd-clinical still hold stale `src/app/base/` copies (last changed
  2026-10); do not extend them — import from `@lifetrenz/core-ui-lib`.

**Plan/history documents** (`MY PLANS/Customize-Consult-Screen-Speciality-Concurrent-Overwrite-Fix/`):
- `03-CACHE-SYNC-FIX-PLAN.md` §4 — original architecture spec.
- `05-REDIS-INDEXEDDB-CACHE-SYNC-RESULTS.md` — settings-module implementation + live test results.
- `06-APP-WIDE-SETTINGS-CACHE-ARCHITECTURE-PLAN.md` — app-wide rollout across
  IP/OP/ER/DC/casesheet, including the branch-mismatch incident, the nurse-role bug found and
  fixed, and the still-deferred nurse-settings backend item — read this one for the fullest
  narrative of what went wrong and how it was diagnosed, alongside this skill's distilled rules.
