# Testing and verification

Part of the `settings-redis-indexeddb-cache` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [SECTION 9 — TESTING & VERIFICATION CHECKLIST](#section-9--testing--verification-checklist)
  - [9.1 How to actually clear/reload IndexedDB during testing](#91-how-to-actually-clearreload-indexeddb-during-testing)
  - [9.2 How to force a clean re-login for a different-role test](#92-how-to-force-a-clean-re-login-for-a-different-role-test)
  - [9.3 Multi-project dev-server memory constraint](#93-multi-project-dev-server-memory-constraint)
  - [9.4 The app's own Cache Management debug panel](#94-the-apps-own-cache-management-debug-panel)

## SECTION 9 — TESTING & VERIFICATION CHECKLIST

Every domain onboarded or every screen migrated must be verified against ALL of these, live,
against `http://localhost:4440/` — never canary, never inferred from reading code alone.

- [ ] **Cold start**: backend `curl` with no `lastSyncAt` on a key Redis has never marked →
      `changed:true`, correct fall-through to the live database, Redis seeded afterward.
- [ ] **Dirty check, unchanged**: immediate repeat call with the exact `lastSyncAt` just returned
      → `changed:false`, no payload.
- [ ] **First real page load populates IndexedDB**: open the domain's cached record directly via
      `browser_evaluate` (or the app's own Cache Management panel) and confirm the full expected
      shape — `cacheKey`, `settingType`, `service`, `dbInfo`, `lastSyncAt`, `data`.
- [ ] **Network call uses the new sync endpoint**, not the old plain endpoint, on the migrated
      screen's load.
- [ ] **Cache-hit path, live**: navigate away and back (a fresh component instance) with a valid
      cached `lastSyncAt` — confirm the sync call sends it, gets `changed:false`, and the screen
      renders correctly with **zero** extra full-fetch call.
- [ ] **Save → cache refresh, full cycle**: perform a real save, inspect the save response and the
      IndexedDB record immediately after — `lastSyncAt` must update WITHOUT any extra GET call
      (Section 5.4). Then trigger a fresh fetch (switch tabs and back) and confirm it correctly
      reports `changed:false` against that new `lastSyncAt`.
- [ ] **Every other consumer of the same domain benefits automatically**: switch to a sibling
      screen that shares the same consuming service and confirm it reuses the already-warm cache
      (no redundant fetch), still renders correctly.
- [ ] **Component/mandatory-field display correctness**: don't just check the network call — select
      real data on the screen (a specialty, a type, a patient) and confirm the rendered
      checkboxes/mandatory markers match known-good ground truth, not just "no errors."
- [ ] **Cross-role / cross-tenant check** (if the domain might be tenant-scoped — see Section 7):
      log in as a different role and, if applicable, a different tenant; confirm the served data
      is correct for THAT context, not silently reused from a prior user's session.
- [ ] **Console clean**: zero errors traceable to the migration. Pre-existing, unrelated console
      noise (there is usually some, in any large codebase) should be identified as pre-existing —
      confirm by checking whether the same warning/error exists on unrelated screens, or existed
      before your change.
- [ ] **Compile clean** for the whole affected Angular project (`ng serve` "Compiled successfully",
      zero `error TS` / `error NG` lines) — Angular compiles a whole lazy-loaded module as one
      unit, so an unrelated pre-existing broken file elsewhere in the same project can block your
      otherwise-correct change from even being testable. See Section 10 for what to do about that.

### 9.1 How to actually clear/reload IndexedDB during testing

`browser_evaluate`'s `indexedDB.deleteDatabase(...)` frequently reports `"blocked"` if any
open connection exists (including the CURRENT page's own service holding one). Reliable sequence:
close the page/tab entirely (`browser_close`), THEN navigate to a fresh URL, THEN attempt the
delete — a genuinely fresh page load has no prior connection to block it. Don't loop retrying the
delete on the same stale page; it will not resolve.

### 9.2 How to force a clean re-login for a different-role test

`localStorage.clear()` + `sessionStorage.clear()` + expiring cookies does **not** clear
IndexedDB — a subsequent different-user login on the same browser profile will still read the
PREVIOUS user's cached settings record. For a domain confirmed genuinely global (Section 7), this
is correct/harmless. For a domain that IS tenant/site-scoped, you must also clear or bypass the
relevant IndexedDB record between role/tenant switches, or your test will silently pass on stale
cross-tenant data.

### 9.3 Multi-project dev-server memory constraint

Each module now runs in its own shell app (`ui/<app>`), so start only the app under test
(`npm run start-hybrid` in that app); there is no `app-routing.module.ts` toggle any more. To test a
core-ui-lib change before it is published, build the library and link or pack it into that one app
(see running-locally). Fully restart the dev server between apps and after adding files — a webpack dev-server watcher can miss a **brand-new file's** creation
entirely (confirmed this session); a full process restart is the only reliable way to pick one up.
Editing an EXISTING file is picked up by the normal watcher fine; only brand-new files need this.

### 9.4 The app's own Cache Management debug panel

`app.topbar.component.ts`/`.html` — opened via the trash-icon button near the user profile —
lists every IndexedDB database on the origin (dynamically, via `indexedDB.databases()`) and can
show a "Synced: ..." line per database. This is hardcoded per DB *name* today (`if (dbInfo.name
=== 'SettingsCacheDB') ...`), not driven by any shared interface — if you add a getter for your
domain's most-recent sync timestamp, wire it the same way `SettingsCacheDB.getMostRecentSyncTimestamp()`
already is, rather than inventing a new UI pattern.
