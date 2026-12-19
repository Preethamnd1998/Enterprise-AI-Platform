# Frontend pattern (Angular)

Part of the `settings-redis-indexeddb-cache` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [SECTION 5 — FRONTEND PATTERN (Angular)](#section-5--frontend-pattern-angular)
  - [5.1 `SettingsCacheDB` — the one shared IndexedDB store](#51-settingscachedb--the-one-shared-indexeddb-store)
  - [5.2 `SettingsCacheServiceType` / `SettingsCacheType` — the extensible registry constants](#52-settingscacheservicetype--settingscachetype--the-extensible-registry-constants)
  - [5.3 The consuming service (one per domain, drop-in `ApiCallBack`-compatible)](#53-the-consuming-service-one-per-domain-drop-in-apicallback-compatible)
  - [5.4 Save-response cache refresh — the other half, easy to miss](#54-save-response-cache-refresh--the-other-half-easy-to-miss)
  - [5.5 `AppSettingsCacheBootstrap` — register your domain, don't build a new bootstrapper](#55-appsettingscachebootstrap--register-your-domain-dont-build-a-new-bootstrapper)

## SECTION 5 — FRONTEND PATTERN (Angular)

### 5.1 `SettingsCacheDB` — the one shared IndexedDB store

Already built, in core-ui-lib (`src/lib/base/service/settings-cache-db.ts`, imported from
`@lifetrenz/core-ui-lib`) — **do not create a second
IndexedDB store for a new domain.** Add a new record under a new `cacheKey` in this same store.

```typescript
export interface SettingsCacheRecord {
    cacheKey: string;     // unique per settings domain, e.g. "CLINICAL_COMPONENT_TREE"
    settingType: string;  // human-readable type tag, usually same as cacheKey
    service: string;      // which backend service/owner this came from — see SettingsCacheServiceType
    dbInfo: string;       // "<DATABASE>.<collection/table>" — for humans debugging the cache, not code logic
    data: unknown;        // the domain's actual payload, opaque to this store
    lastSyncAt: string;   // ISO-8601, exactly what the backend returned
}
```

`get(cacheKey)` / `set(record)` are the only two operations; both fail open (any IndexedDB error
→ treat as a miss / swallow the write) — never let a cache-layer problem surface as a screen
error. If you need to inspect what's cached, this store is also what backs the app's own
"Cache Management" debug panel (`app.topbar.component.ts`) — see Section 9.4.

### 5.2 `SettingsCacheServiceType` / `SettingsCacheType` — the extensible registry constants

core-ui-lib `src/lib/base/api/settings-cache-type-constant.ts`. Add one entry per new backend service you
onboard, and one entry per new settings payload type:

```typescript
export class SettingsCacheServiceType {
    public static USER_MGMT = "USER-MGMT";
    // Add yours, e.g.:
    // public static IPD_CLINICAL = "IPD-CLINICAL";
}

export class SettingsCacheType {
    public static CLINICAL_COMPONENT_TREE = "CLINICAL_COMPONENT_TREE";
    // Add yours, e.g.:
    // public static NURSE_SETTINGS = "NURSE_SETTINGS";
}
```

These are metadata (recorded on the `SettingsCacheRecord`, shown in the debug panel) — they are
NOT the IndexedDB key by themselves unless you choose to make them one; a `cacheKey` can equal a
`SettingsCacheType` value directly when there's exactly one instance of that type globally (as
with the clinical-component tree), or be composed (`${type}:${scopeId}`) if the domain is
naturally scoped (per-site, per-customer, etc. — see Section 7 before assuming global is correct).

### 5.3 The consuming service (one per domain, drop-in `ApiCallBack`-compatible)

This is the ONLY thing a screen calls. Real, complete example
(core-ui-lib `src/lib/base/service/clinical-settings-cache.service.ts`), adapt names for your domain:

```typescript
@Injectable({ providedIn: 'root' })
export class ClinicalSettingsCacheService {
    private readonly cacheKey = SettingsCacheType.CLINICAL_COMPONENT_TREE;

    constructor(private apiService: ApiService, private settingsCache: SettingsCacheDB) {}

    getClinicalComponents(callback: ApiCallBack): void {
        this.settingsCache.get(this.cacheKey).subscribe((cached) => {
            const apiObject: ApiCallHelper = {} as ApiCallHelper;
            apiObject.service = CommonApiConstant.CLINICAL_COMPONENT_TREE_SYNC_GET;
            apiObject.method = 'GET';
            if (cached?.lastSyncAt) {
                apiObject.params = new HttpParams().set('lastSyncAt', cached.lastSyncAt);
            }

            const syncCallback: ApiCallBack = {
                onResult: (result: any, _type: any, other?: any) => {
                    const body = result?.data;
                    if (body && body.changed === false && cached) {
                        // Cache hit — serve the locally-stored copy, zero extra network cost.
                        callback.onResult({ data: cached.data }, CommonApiConstant.CLINICAL_COMPONENT_GET, other);
                        return;
                    }
                    const freshData = body?.data ?? [];
                    if (body?.lastSyncAt) {
                        this.settingsCache.set({
                            cacheKey: this.cacheKey,
                            settingType: SettingsCacheType.CLINICAL_COMPONENT_TREE,
                            service: SettingsCacheServiceType.USER_MGMT,
                            dbInfo: 'LTHS-USER-MGMT.clinical_component',
                            data: freshData,
                            lastSyncAt: body.lastSyncAt,
                        }).subscribe();
                    }
                    callback.onResult({ data: freshData }, CommonApiConstant.CLINICAL_COMPONENT_GET, other);
                },
                onError: () => {
                    // Sync endpoint failed for ANY reason — fall back to the plain, always-correct
                    // fetch. A cache-layer problem must never surface as a screen-level error.
                    const fallback: ApiCallHelper = {} as ApiCallHelper;
                    fallback.service = CommonApiConstant.CLINICAL_COMPONENT_GET;
                    fallback.method = 'GET';
                    this.apiService.getData(fallback, callback, CommonApiConstant.CLINICAL_COMPONENT_GET);
                },
            };

            this.apiService.getData(apiObject, syncCallback, CommonApiConstant.CLINICAL_COMPONENT_TREE_SYNC_GET);
        });
    }

    /** Called once at login by AppSettingsCacheBootstrap. Fire-and-forget; a failed warm just
     * means the first real call does the fetch itself. */
    warmCache(): void {
        this.getClinicalComponents({ onResult: () => {}, onError: () => {} });
    }
}
```

**Non-negotiable rule**: `callback.onResult(...)` on BOTH the cache-hit and cache-miss branches
must pass the exact same `type` constant the OLD, pre-migration plain-GET call used, and the exact
same result shape (`{ data: ... }`) the screen's existing `switch (type)` handler already expects.
This is what makes the migration a zero-diff change for every consuming screen — verify this by
reading the screen's own `onResult`/`case` block before writing the new service, not after.

### 5.4 Save-response cache refresh — the other half, easy to miss

If this domain's save endpoint(s) already return the fresh full data in their response (check —
many do, since screens re-render from the save response today), feed that response into the cache
directly, so the very next fetch is already a hit with **zero** extra network round trip:

```typescript
private refreshCacheFromSaveResponse(result: any): void {
    const data = result?.data;
    if (!data || typeof data !== 'object') return;
    // Adapt this line to your domain's actual save-response shape — e.g. an object keyed by
    // section name (as in the real example) vs. already being an array.
    const tree = Object.values(data).filter((doc) => doc && typeof doc === 'object');
    if (!tree.length) return;
    this.settingsCache.set({
        cacheKey: this.cacheKey,
        settingType: SettingsCacheType.YOUR_TYPE,
        service: SettingsCacheServiceType.YOUR_SERVICE,
        dbInfo: '...',
        data: tree,
        // Safe to use the CLIENT's own clock here: the backend's Redis mark happens
        // synchronously, server-side, BEFORE this save response is even sent — so by the time
        // this callback runs, the client's clock is always at or after that mark. The next real
        // sync call only ever sees "unchanged" when nothing genuinely changed since.
        lastSyncAt: new Date().toISOString(),
    }).subscribe();
}
```

Wrap every save method for this domain with this refresh, e.g. via a small
`wrapSaveCallbackForCacheRefresh(callback)` helper that calls this then forwards to the caller's
own callback unchanged (see the real `user-management.service.ts` for the full pattern).

### 5.5 `AppSettingsCacheBootstrap` — register your domain, don't build a new bootstrapper

core-ui-lib `src/lib/base/service/app-settings-cache-bootstrap.service.ts`. Add one entry to its registry:

```typescript
private get registry(): SettingsCacheBootstrapEntry[] {
    return [
        {
            type: SettingsCacheType.CLINICAL_COMPONENT_TREE,
            service: SettingsCacheServiceType.USER_MGMT,
            warm: () => this.clinicalSettingsCache.warmCache(),
        },
        // Add yours:
        // {
        //     type: SettingsCacheType.NURSE_SETTINGS,
        //     service: SettingsCacheServiceType.IPD_CLINICAL,
        //     warm: () => this.nurseSettingsCache.warmCache(),
        // },
    ];
}
```

Each entry runs independently, in parallel, on its own try/catch — one domain's backend being
slow or down must never block another domain's cache from becoming usable. This is deliberately
**not** a single combined "one API call for everything" endpoint: different domains typically live
on different backend microservices with different databases; a genuine single endpoint would mean
one service calling another over the network just to answer a settings read, adding real coupling
and a new failure mode for no benefit. One registry, one shared frontend entry point, many
independent backend calls underneath — that is the correct shape of "single" here.

This bootstrap is already wired into `AppService.onResult()`'s `UM_USER_PROFILE_` handler, right
after `autoCheckAndClearAccessRightsCache()` — the same point `AccessRightsCacheService`'s own
post-login check already runs from. **Do not** add a second hook point; `AppComponent.ngOnInit()`
runs too early (customerBusinessId/roles aren't reliably populated there yet — confirmed by
reading the actual login flow, not assumed).
