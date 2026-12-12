# Backend pattern (Spring Boot)

Part of the `settings-redis-indexeddb-cache` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [SECTION 4 — BACKEND PATTERN (Spring Boot / Java)](#section-4--backend-pattern-spring-boot--java)
  - [4.1 The Redis wrapper (reuse, don't reinvent)](#41-the-redis-wrapper-reuse-dont-reinvent)
  - [4.2 The well-known cache key](#42-the-well-known-cache-key)
  - [4.3 Mark the key at the write choke point(s), not at every save endpoint](#43-mark-the-key-at-the-write-choke-points-not-at-every-save-endpoint)
  - [4.4 The sync response DTO](#44-the-sync-response-dto)
  - [4.5 The service method](#45-the-service-method)
  - [4.6 The controller endpoint](#46-the-controller-endpoint)

## SECTION 4 — BACKEND PATTERN (Spring Boot / Java)

### 4.1 The Redis wrapper (reuse, don't reinvent)

If the owning service already has a `ScopeCacheService`-shaped bean (a thin Redis wrapper exposing
`getLastChangedAt(...)` / `markChanged(...)` / `markChangedAt(...)`), **reuse it** — do not build a
second Redis abstraction per domain. Real example
(`user-management-service/src/main/java/.../service/ScopeCacheService.java`, referenced from
`ClinicalComponentServiceImpl`):

```java
Optional<Instant> getLastChangedAt(String... keyParts);   // empty = cold start / cache miss
void markChanged(String... keyParts);                      // marks "now", with TTL
void markChangedAt(String... keyParts, Instant at);        // marks a specific instant (used to
                                                            // seed the mark on cold start with the
                                                            // exact instant just returned to the
                                                            // caller, so the two are consistent)
```

- `@Autowired(required = false)` so the whole feature degrades gracefully when Redis is disabled
  (`redis.enabled=false`) — every call site must tolerate this bean being `null`.
- Every Redis operation is wrapped to fail open (swallow the exception, log, proceed as if the key
  were absent) — a Redis outage must never turn into a 500 for a settings read.
- **If your service doesn't have this bean yet** (e.g. it's a service never onboarded to any
  cache/sync pattern before — check first, don't assume), build one this shape before anything
  else. Confirm Redis is actually wired for that service (connection config, health check) before
  writing code against it.

### 4.2 The well-known cache key

Pick ONE key (a tuple of short strings, matching whatever `getLastChangedAt`/`markChanged` already
takes) that represents "this whole settings domain changed." Real example:
`("GLOBAL", "ALL", "TREE")` for the clinical-component tree. Keep it distinct from any per-scope
keys the service might already have (e.g. `cc:{documentId}:{axis}:{admitType}` in this same
service) — this key means "the WHOLE domain," not one slice of it.

### 4.3 Mark the key at the write choke point(s), not at every save endpoint

Find where every save for this domain actually persists (there are usually 1–2 low-level
primitives every save endpoint funnels through — e.g. `casWrite()` / `casWriteMulti()` in this
codebase's `ClinicalComponentServiceImpl`). Add the mark call **there**, once or twice, right after
the successful write:

```java
// Mark this domain's global sync key dirty. Every save endpoint for this domain funnels through
// this one primitive, so this single line is the one choke point that invalidates the cache for
// every caller, without a mark call needing to be added to each save endpoint individually.
scopeCacheService.markChanged("GLOBAL", "ALL", "TREE");
```

If a domain's saves do NOT funnel through a shared low-level primitive (each save endpoint writes
directly), you must add this mark call to **every** save endpoint for that domain — audit for this
before assuming a single choke point exists. Missing even one save endpoint means saves through
that one path silently never invalidate the cache.

### 4.4 The sync response DTO

One field-for-field-identical shape per domain (or reuse one generic one if the domain's payload
type allows). Real example (`FullTreeSyncResponse.java`):

```java
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FullTreeSyncResponse {
    private boolean changed;
    private List<ClinicalComponent> data;   // your domain's actual payload type here
    private String lastSyncAt;

    public static FullTreeSyncResponse unchanged() {
        return new FullTreeSyncResponse(false, null, null);
    }
}
```

### 4.5 The service method

```java
public FullTreeSyncResponse getFullTreeSync(String lastSyncAt) throws Exception {
    Instant clientLastSync;
    try {
        clientLastSync = lastSyncAt != null ? Instant.parse(lastSyncAt) : Instant.EPOCH;
    } catch (Exception ex) {
        clientLastSync = Instant.EPOCH;   // malformed/missing param — treat as "never synced"
    }

    Optional<Instant> cachedChangedAt = scopeCacheService.getLastChangedAt("GLOBAL", "ALL", "TREE");
    if (cachedChangedAt.isPresent() && !cachedChangedAt.get().isAfter(clientLastSync)) {
        return FullTreeSyncResponse.unchanged();
    }

    List<ClinicalComponent> data = getYourDomainsFullData();  // the existing, already-correct
                                                               // "get everything" method for this
                                                               // domain — reuse it, don't rewrite it

    Instant effectiveChangedAt = cachedChangedAt.orElseGet(Instant::now);
    if (!cachedChangedAt.isPresent()) {
        // Cold start: Redis has never seen a mark for this key (first deploy of this pattern for
        // this domain, or Redis was flushed). Seed it now with the SAME instant returned to the
        // caller, so the client's very next sync call with this lastSyncAt compares correctly.
        scopeCacheService.markChangedAt("GLOBAL", "ALL", "TREE", effectiveChangedAt);
    }

    return new FullTreeSyncResponse(true, data, effectiveChangedAt.toString());
}
```

**This is the single most important cold-start rule in this whole document**: an empty
`getLastChangedAt` result is NEVER treated as "unchanged." It always falls through to a live read.
Only a *present* timestamp that is not-after the client's is treated as unchanged. Getting this
backwards means a fresh deployment serves nobody any data until some unrelated save happens to
mark the key.

### 4.6 The controller endpoint

```java
@GetMapping("/your-domain/sync")
public ApplicationResponse<FullTreeSyncResponse> getFullTreeSync(
        @RequestParam(value = "lastSyncAt", required = false) String lastSyncAt) throws ApplicationException {
    try {
        return new ApplicationResponse<>(SUCCESS, "200", null,
                this.yourDomainService.getFullTreeSync(lastSyncAt));
    } catch (Exception e) {
        return new ApplicationResponse<>(ERROR, "500", e.getLocalizedMessage(), null);
    }
}
```

Add this as a **new** endpoint alongside the domain's existing plain "get everything" endpoint —
never replace or remove the old one; other, not-yet-migrated consumers may still call it directly,
and the sync endpoint's `onError` fallback path (Section 5) depends on it still existing.
