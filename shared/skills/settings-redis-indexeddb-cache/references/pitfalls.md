# Known pitfalls

Part of the `settings-redis-indexeddb-cache` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [SECTION 10 — KNOWN PITFALLS & GOTCHAS (learned the hard way this session)](#section-10-known-pitfalls-gotchas-learned-the-hard-way-this-session)

## SECTION 10 — KNOWN PITFALLS & GOTCHAS (learned the hard way this session)

- **A "stale, unrelated-looking" local git branch may actually be the CORRECT one.** Before
  assuming a submodule's checked-out branch is wrong because its name collides with something
  unfamiliar, check what commit the OUTER repo's own branch actually pins for that submodule
  (`git ls-tree HEAD -- path/to/submodule` in the outer repo) and compare — it may already be
  exactly right, just checked out incorrectly at some point.
- **Fixing the branch does not guarantee a clean compile.** Two submodules can each be on their
  own individually-"correct" pinned commit and still be mutually API-incompatible if their pins
  were chosen at different points in a shared dependency's (e.g. `clinical-casesheet`) history.
  This is a real, pre-existing inconsistency to report, not something to silently work around by
  re-pinning submodules yourself without explicit instruction.
- **Neutralizing pre-existing unrelated compile errors can reveal a "next layer".** Fixing the
  first batch of `error TS` lines can surface template-level (`NG8001`/`NG8002`) or DI-level
  (`NG2003`) errors that only appear once the file compiles far enough for the Angular compiler to
  reach them. Budget for at least one more pass; re-check the log after the first batch is clean.
- **Deleting an import and typing a constructor param `any` can silently break Angular DI**, not
  just fail to compile. If the removed class was injected via the constructor, Angular's compiler
  needs an actual resolvable token; `any` may inject `undefined` at runtime, or the compiler may
  refuse with an NG2003 diagnostic. If the class is genuinely gone upstream and the property is
  only ever used for its shape (e.g. `.tableArray`), convert it to a **plain, non-DI class field**
  with that same shape instead of a bare `any` DI parameter.
- **A "no user-specific access configured" fallback path can itself be broken and never noticed**,
  because it's rarely exercised — it only runs when a user has ZERO components under normal
  filtering. Testing with only one, already-well-configured test account will never hit it; test
  with a genuinely different role, not just a different login.
- **A settings domain being "global" (not tenant-scoped) is a real property of THIS codebase's
  current data model for the clinical-component tree specifically** — verified by reading the
  active backend method and finding no `customerBusinessId` filtering (a tenant-scoped version
  exists only as dead, commented-out code). Do not generalize this to every future domain; check
  each one independently (Section 7).
- **Background dev-server process launches on Windows**: `Start-Process -FilePath "cmd.exe"
  -ArgumentList '/c', 'npm', 'run', 'start-hybrid' -WorkingDirectory <dir> -RedirectStandardOutput
  <log> -RedirectStandardError <errlog> -WindowStyle Hidden -PassThru` is the reliable pattern in
  this environment; a `System.Diagnostics.Process` + `Start-Job` combo has been observed to fail
  silently (process exits immediately, no log ever created).
