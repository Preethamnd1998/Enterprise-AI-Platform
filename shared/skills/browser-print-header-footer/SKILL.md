---
name: browser-print-header-footer
description: "Fixes and ports the shared iframe + table thead/tfoot browser-print technique used by casesheet and report print components: repeating header, pinned footer, iframe style loss, clipped content and page-break fragmentation. Use when a print layout is blank, unstyled, clipped or split across pages, or when adding a new multi-page print flow."
metadata:
  scope: frontend-print-layout
  stack: "angular, html-table-print, css-print-media"
---

# Print Header/Footer/Browser-Print Skill — Multi-Page Print RCA & Fix Pattern

> The institutional pattern for making a header repeat on every printed page and a footer pin to
> the bottom of every printed page in this codebase's Angular print flows (the shared
> "browser-print" technique), plus every regression found across its three known real
> implementations and exactly why each one happened. Read this top to bottom before touching a
> `print()`/`printPage()` method that currently calls `window.print()` directly on multi-page
> content — it is written so an agent with zero prior context on this codebase's print flows can
> port the fix correctly and diagnose a recurrence without re-deriving the root causes from
> scratch.

## When to use this skill

Load this skill immediately when the task is any of:
- "Logo/header only prints on one page, not every page" / "footer should be pinned to the
  bottom of every printed page" (the original bug shape — Redmine #49419).
- Porting the iframe + `<table>` browser-print technique (§10a) to a **new** casesheet/report
  component that currently calls `window.print()` directly on multi-page content. This is
  genuinely common functionality — treat a new request to "add print with repeating
  header/footer" as "port this skill's pattern," not as a fresh design problem.
- Print output is blank, unstyled, has a gap under the header, is missing its footer, has too
  many nested borders, splits a bordered/backgrounded box awkwardly across a page break, loses a
  CSS override to a PrimeFlex utility class, cuts a flex-laid-out block (e.g. a signature) in half
  across two pages, or doesn't fit on one page — on **any** component already using this iframe
  technique, including but not limited to `ProcedureSummaryComponent`, `PacPrintOutComponent`, or
  `PrintOrderComponent`.
- Any task touching `ProcedureSummaryComponent.printPage()`, `PacPrintOutComponent.print()`,
  `PrintOrderComponent.print()` / `PrintOrderModelComponent` (the order-selection screen that
  launches it), `PrintPatientDetailsComponent`, or `NonOtProcedureReportComponent` (the working
  reference).

**Known real implementations of this one shared pattern** (read §14 for what the third one fixed):
1. `ProcedureSummaryComponent.printPage()` — `.../case-sheet/procedure-summary/procedure-summary.component.ts`
2. `PacPrintOutComponent.print()` — `.../case-sheet/casesheet-component/pac-print-out/pac-print-out.component.ts`
3. `PrintOrderComponent.print()` — `.../case-sheet/casesheet-component/print-order/print-order.component.ts`,
   launched from `PrintOrderModelComponent` (the order-type/item selection screen) at
   `.../casesheet-render/casesheet/print-order-model/print-order-model.component.ts` — **that
   selection screen itself has no print/header/footer logic**; it only builds the selection and
   navigates to/embeds `<app-print-order>`, which is where this pattern actually lives.

Do NOT use this skill for print styling that has nothing to do with multi-page pagination,
header repetition, or footer pinning (e.g. a one-page print layout with no header/footer
requirement) — §9's border/spacing cleanup is PacPrintOutComponent-specific polish, not a
general print-styling guide.

---

## Root causes §1–§9

The narrative RCA lives in [references/root-causes.md](references/root-causes.md). Read the section that matches the symptom:

- [1. The original bug report](references/root-causes.md#1-the-original-bug-report)
- [2. Root cause #1 — plain `window.print()` cannot repeat/pin content](references/root-causes.md#2-root-cause-1--plain-windowprint-cannot-repeatpin-content)
- [3. Root cause #2 — moving into an iframe strips Angular's compiled styles](references/root-causes.md#3-root-cause-2--moving-into-an-iframe-strips-angulars-compiled-styles)
- [4. Root cause #3 — a global print stylesheet hides everything by default](references/root-causes.md#4-root-cause-3--a-global-print-stylesheet-hides-everything-by-default)
- [5. Root cause #4 — leftover empty wrapper creates a gap between logo and patient details](references/root-causes.md#5-root-cause-4--leftover-empty-wrapper-creates-a-gap-between-logo-and-patient-details)
- [6. Class-name collision — two different elements are both called `.print-header`](references/root-causes.md#6-class-name-collision--two-different-elements-are-both-called-print-header)
- [7. Porting the fix to a component with no existing footer](references/root-causes.md#7-porting-the-fix-to-a-component-with-no-existing-footer)
- [8. On-screen visibility is per-component — do not conflate it across components](references/root-causes.md#8-on-screen-visibility-is-per-component--do-not-conflate-it-across-components)
- [9. Print-layout cleanup — borders, spacing, content clipping](references/root-causes.md#9-print-layout-cleanup--borders-spacing-content-clipping)

## 10. Reference implementation

Moved to [references/reference-implementation.md](references/reference-implementation.md).

## 11. Diagnostic checklist (walk in order on a recurrence)

If a print-related bug ("logo not repeating", "footer missing", "content blank", "unstyled", "gap under header", "content cut off", "too many borders") comes up on a **different** casesheet/report component, walk this checklist in order — it maps directly to the root causes above:

1. **Does `print()`/`printPage()` call `window.print()` directly?**
   → Root cause #1. Port the iframe + `<table><thead>/<tbody>/<tfoot>` pattern (§10a).

2. **After porting the iframe pattern, does styled content (grids, fieldsets, patient-details) render unstyled?**
   → Root cause #2. Confirm the app's `link[rel="stylesheet"]` / `<style>` tags are being copied into the iframe `<head>` *before* the custom print `<style>` block.

3. **Is the entire print output blank?**
   → Root cause #3. Check whether a global hide-everything print rule (e.g. `body * { visibility: hidden }`) got pulled into the iframe via the stylesheet copy, with no matching re-reveal element present in the iframe DOM. Fix: add `body *, body { visibility: visible !important; }` to the iframe's own `<style>` block.

4. **Is there a blank gap between the header logo and the next content block?**
   → Root cause #4. Check whether removing the header (or an equivalent element) left an empty parent wrapper behind in the clone. Remove the wrapper too if it has no remaining children.

5. **Did an unrelated block (e.g. a patient-details grid, or something bigger than intended) get pulled into the repeating header/footer?**
   → Root cause/trap #6. Check for a class-name collision between an outer wrapper and an inner, more specific element. Scope the `querySelector` to the specific inner element, never the bare class name.

6. **Does the header/footer show or hide on the live screen when it shouldn't (or vice versa)?**
   → Check §8 first — confirm what THIS specific component's intended screen behavior actually is (it may differ from other components) before adding/removing any `display: none` screen rule. Don't assume one component's convention applies to another.

7. **Is content getting silently cut off at a page boundary (not just badly paginated)?**
   → Check for `overflow: hidden` combined with `max-height: <percentage>` on the section wrapper inside `@media print`. Switch to `overflow: visible; max-height: none` and rely on `page-break-inside: avoid` alone to keep blocks intact.

8. **Too many nested borders/boxes in the printed output?**
   → Very likely pre-existing template/theme styling, not something introduced by the print-technique change. Fix via `@media print` overrides only (strip inner borders to dividers, keep one outer container border) — never restructure the HTML or touch on-screen styling to "fix" print-only cosmetics.

9. **A bordered/backgrounded box renders oddly (missing edge, doubled edge) right at a page break?**
   → §14c. Add `box-decoration-break: clone` (with the `-webkit-` prefix) to that box.

10. **A CSS override for a PrimeFlex/utility class (`.mb-2`, `.mb-3`, `.mt-3`, etc.) has no visible effect even though it's present in the injected print `<style>` block, after the app's stylesheets?**
    → §14d. Specificity, not source order — Angular compiles the utility class to a
    class+attribute selector. Repeat/combine the class selector (`.mb-3.mb-3`) to match it.

11. **A flex-laid-out block (signature, small card) gets cut in half across two printed pages despite a page-break-avoid rule?**
    → §14e. Switch that block from `display: flex` to block flow inside `@media print`.

12. **Print content doesn't fit on one page and it's expected to?**
    → §14f. Reduce base font-size/line-height and tighten heading/cell padding inside
    `@media print` — scoped the same way as §9/§14f, never touching on-screen sizing.

---

## 12. Strict do-not rules

- ❌ **Do not keep calling `window.print()` directly** on multi-page content that needs a repeating header or a pinned footer — port the iframe + `<table>` technique (§10a) instead.
- ❌ **Do not skip copying the app's real stylesheets into the iframe.** A hand-written override `<style>` block alone will not style classes defined by the app's compiled CSS (§3).
- ❌ **Do not touch the global `_invoice.scss` / `custom-styles.css` hide-everything print rules.** Neutralize them *inside the iframe's own* `<style>` block (`body *, body { visibility: visible !important; }`) — other print flows in the app still depend on the global rules as-is (§4).
- ❌ **Do not leave an emptied parent wrapper behind** after removing a header/footer node from the clone — check `hasChildNodes()` and remove the wrapper too if it's now empty (§5).
- ❌ **Do not use an unscoped `querySelector('.print-header')` / `.print-footer`** when the same class name exists at more than one nesting level — scope to the specific inner element (§6).
- ❌ **Do not copy one component's on-screen visibility rule onto a sibling component without checking that sibling's own intended behavior first** — on-screen visibility is a deliberate per-component choice, not a shared convention (§8).
- ❌ **Do not fix clipped content by adjusting `max-height` percentages** — switch to `overflow: visible; max-height: none` and rely on `page-break-inside: avoid` (§9a).
- ❌ **Do not restructure HTML or touch on-screen styling to fix print-only cosmetic issues** (excess borders/spacing) — scope every such fix inside `@media print` (§9).
- ❌ **Do not clone print content before its asynchronously-loaded images (signature, site logo, footer image) have actually rendered** — the clone will capture empty/broken `<img>` tags (§14b).
- ❌ **Do not assume `!important` + later source order wins a specificity fight against an Angular-encapsulated PrimeFlex utility class** — match or exceed its specificity instead (§14d).
- ❌ **Do not lay out a block that must survive a page break with `display: flex`** — Chrome's print engine can split it across two pages regardless of page-break-avoid rules; use block flow in `@media print` (§14e).
- ❌ **Do not invent a new print mechanism for a component that needs a repeating header/pinned footer.** At least three components already share this exact pattern — port it (§14), don't reinvent it.

---

## 13. Agent integration rules

### Loading
Any agent or developer given a task matching any of the following MUST load this skill first:
- "Header/logo not repeating on every printed page" / "footer not pinned to bottom" on a
  casesheet/report print flow.
- Porting the iframe print technique to a new print component — this is shared, common app
  functionality (§14), so default to reusing this pattern rather than inventing a new one.
- Print output blank, unstyled, gapped, clipped, over-bordered, split awkwardly across a page
  break, not fitting on one page, or losing a CSS override to a utility class, on a component
  already using this technique.
- Any task touching `ProcedureSummaryComponent`, `PacPrintOutComponent`, `PrintOrderComponent`,
  `PrintOrderModelComponent`, `PrintPatientDetailsComponent`, or `NonOtProcedureReportComponent`.

### Precedence
1. **Never truncate content** to fix a layout/clipping issue — switch `overflow`/`max-height`
   handling instead (§9a, §12).
2. **Per-component on-screen visibility is authoritative over "consistency with a sibling
   component"** — check §8's table (or the live component) before changing any screen-visibility
   rule.
3. **This skill's iframe + `<table>` pattern wins over inventing a new print mechanism** for a
   new component with the same repeating-header/pinned-footer requirement.
4. **Explicit user instructions in the current task** win over everything when unambiguous.

### Reporting back
When an agent completes work under this skill, report:
- Which root cause(s) (§2–§6) applied, with the specific symptom observed.
- Whether the component already had a footer, or one was newly added (§7).
- The component's confirmed on-screen visibility behavior for header and footer, and how it was
  confirmed (read the live template/SCSS, not assumed from a sibling component).
- Any pre-existing, unrelated print-layout issues surfaced (§9) — named explicitly as
  pre-existing, with evidence.

---

## 14. Newer fixes — learned from `PrintOrderComponent`'s independent port

Moved to [references/print-order-fixes.md](references/print-order-fixes.md).

## Related

- `modern-web-guidance`: print media and CSS fragmentation basics.
- `testing-fixes`: the test pass this skill's checks run inside (`shared/playbooks/testing-playbook.md`).
