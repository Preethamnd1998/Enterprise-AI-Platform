# Root causes and fixes (Redmine #49419)

Part of the `browser-print-header-footer` skill; read [SKILL.md](../SKILL.md) first.

> `<app>/projects/clinical-casesheet` and `<app>/projects/patient-lib` are submodules (repos
> `ui/ui-library/clinical-casesheet`, `ui/ui-library/patient-lib`) in each shell that uses them, e.g.
> `opd-clinical`, `front-desk`. They were under lifetrenz-core before 2026-12-14.

## Contents

- [1. The original bug report](#1-the-original-bug-report)
- [2. Root cause #1 — plain `window.print()` cannot repeat/pin content](#2-root-cause-1--plain-windowprint-cannot-repeatpin-content)
- [3. Root cause #2 — moving into an iframe strips Angular's compiled styles](#3-root-cause-2--moving-into-an-iframe-strips-angulars-compiled-styles)
- [4. Root cause #3 — a global print stylesheet hides everything by default](#4-root-cause-3--a-global-print-stylesheet-hides-everything-by-default)
- [5. Root cause #4 — leftover empty wrapper creates a gap between logo and patient details](#5-root-cause-4--leftover-empty-wrapper-creates-a-gap-between-logo-and-patient-details)
- [6. Class-name collision — two different elements are both called `.print-header`](#6-class-name-collision--two-different-elements-are-both-called-print-header)
- [7. Porting the fix to a component with no existing footer](#7-porting-the-fix-to-a-component-with-no-existing-footer)
- [8. On-screen visibility is per-component — do not conflate it across components](#8-on-screen-visibility-is-per-component--do-not-conflate-it-across-components)
- [9. Print-layout cleanup — borders, spacing, content clipping](#9-print-layout-cleanup--borders-spacing-content-clipping)

## 1. The original bug report

Screenshots on Redmine #49419 showed, when printing a multi-page casesheet report:
- The hospital logo (header) appeared only once, on whatever page it happened to land on — not on every printed page ("LOGO should be static").
- The footer logo/accreditation strip appeared only at the very end of the content, not pinned to the bottom of every page ("footer should be on bottom").

The user separately pointed at a **working reference** — `NonOtProcedureReportComponent` (the "Non OT Results" eye-icon print preview in Front Desk Management → Reports) — where the header and footer render correctly on every page.

**Components fixed:**
1. `ProcedureSummaryComponent` — `procedure-summary.component.ts` / `.html` / `.scss` (`<app>/projects/clinical-casesheet/src/module/case-sheet/procedure-summary/`)
2. `PacPrintOutComponent` — `pac-print-out.component.ts` / `.html` / `.scss` (`<app>/projects/clinical-casesheet/src/module/case-sheet/casesheet-component/pac-print-out/`)

**Reference (working) component used as the model:**
`NonOtProcedureReportComponent` — `<app>/projects/patient-lib/src/lib/patient-lib/diagnostic-results/NonOtProcedureReportComponent.component.ts` / `.html`

Shared header/patient-details component used by both fixed components:
`PrintPatientDetailsComponent` — `<app>/projects/clinical-casesheet/src/module/case-sheet/casesheet-component/print-patient-details/print-patient-details.component.ts` / `.html` / `.scss`

## 2. Root cause #1 — plain `window.print()` cannot repeat/pin content

**Where:** `ProcedureSummaryComponent.printPage()` and `PacPrintOutComponent.print()` (both, originally) simply called `window.print()`.

**Why this fails for multi-page documents:**
Native browser printing has no concept of "repeat this DOM node on every printed page" or "pin this node to the bottom of every page" for arbitrary HTML/CSS. A plain `<div>` header/footer just sits once in the document's normal flow — wherever the page-break math lands it, that's the only place it prints.

**How the reference solves it — `NonOtProcedureReportComponent.print()`:**
1. Clones the printable root (`.layout-invoice-content`).
2. Pulls the header (`.header-content`) and footer (`.hospital-footer`) OUT of the clone (`outerHTML` captured, then `.remove()`).
3. Creates a hidden, off-screen `<iframe>`.
4. Writes a **new, isolated HTML document** into that iframe:
   ```html
   <table>
     <thead><tr><td>HEADER</td></tr></thead>
     <tbody><tr><td class="print-body">BODY</td></tr></tbody>
     <tfoot><tr><td>FOOTER</td></tr></tfoot>
   </table>
   ```
   - `<thead>` is a native browser printing primitive: **browsers repeat `<thead>` content at the top of every printed page** when a `<table>` spans multiple pages.
   - `<tfoot>` is styled `position: fixed; bottom: 12mm` so it's pinned to the bottom of every page regardless of table pagination behavior (fixed-position is more reliable across browsers than relying on `tfoot` repetition alone).
5. Calls `iframe.contentWindow.print()` on that isolated document instead of `window.print()`.
6. Removes the iframe after `afterprint`.

**Fix applied (same pattern ported to both components):**
- `ProcedureSummaryComponent.printPage()` → `procedure-summary.component.ts:674-830` (approx.)
- `PacPrintOutComponent.print()` → `pac-print-out.component.ts:640-770` (approx.)

Both now build the same iframe + `<table><thead>/<tbody>/<tfoot>` structure.

## 3. Root cause #2 — moving into an iframe strips Angular's compiled styles

**Symptom (first regression found after the initial fix):** After switching to the iframe technique, the patient-details block (Patient Name / MPI / Encounter / Gender / Date / Physician) printed as a **plain unstyled stacked list** instead of the reference's clean two-column, colon-aligned grid.

**Why:** The iframe is a brand-new, blank HTML document (`iframeDocument.open()/write()/close()`). It has **none** of the app's compiled CSS. A first pass that only injects a small hand-written `<style>` block (table/header/footer rules) misses anything that defines `.patient-grid`, `.detail-row`, `.detail-label`, `.detail-value`, `p-fieldset` styling, etc. Those come from the app's real bundled stylesheets (`<link rel="stylesheet">` tags and Angular-injected `<style>` tags in the live document `<head>`), which must be copied over.

**Why the reference component doesn't hit this:** `NonOtProcedureReportComponent`'s header/patient-detail markup is written entirely with **inline `style="..."` attributes** in its HTML template — it has zero dependency on external CSS classes, so cloning it into a bare iframe "just works." `PrintPatientDetailsComponent` (used by both fixed components) instead relies on real SCSS classes, so it does NOT survive an unstyled iframe.

**Fix:** Before `iframeDocument.write()`, copy every `link[rel="stylesheet"]` and `<style>` tag from the live `document` into the iframe's `<head>`, placed **before** the print-specific override `<style>` block (so print overrides still win the cascade):
```ts
const appStyles: string[] = [];
document.querySelectorAll('link[rel="stylesheet"]').forEach((lnk) => {
  const href = (lnk as HTMLLinkElement).href;
  if (href) appStyles.push(`<link rel="stylesheet" href="${href}">`);
});
document.querySelectorAll("style").forEach((st) => {
  appStyles.push(`<style>${st.innerHTML}</style>`);
});
```
Also harden the print timing: instead of a blind `setTimeout`, wait for each injected `<link>` stylesheet's `load`/`error` event (external stylesheets load asynchronously in the iframe) before calling `print()`, with a `1500ms` hard fallback so printing never hangs indefinitely.

## 4. Root cause #3 — a global print stylesheet hides everything by default

**Symptom (second regression):** After fixing the missing styles, the print preview showed the header and footer correctly repeating, but the **entire body was blank** — no patient details, no diagnosis sections, nothing.

**Root cause:** Two global stylesheets, loaded app-wide, define:
- `<app>/src/assets/layout/styles/layout/_invoice.scss` (each shell app has its own copy, e.g. opd-clinical)
- `<app>/src/assets/layout/styles/theme/custom-styles.css`

Both contain the identical rule:
```css
@media print {
  body * { visibility: hidden; }
  .layout-invoice-content { position: absolute; left: 0; top: 0; }
  .layout-invoice-content * { visibility: visible; ... }
}
```
This is the app's existing (and, for a single `window.print()` call on the *live* page, correct) mechanism: hide the whole page except the on-screen `.layout-invoice-content` element, which is then positioned absolutely at the print origin.

Because copying app stylesheets into the iframe (§3) pulls this rule into the iframe too, and because the iframe markup only injects `clone.innerHTML` (the **contents** of `.layout-invoice-content`) into a plain `<td>` — the element carrying the literal class `.layout-invoice-content` never exists inside the iframe's own DOM — nothing matches the re-reveal selector `.layout-invoice-content *`, so `body * { visibility: hidden }` hides everything with nothing to un-hide it.

**Fix:** Add an unconditional override in the iframe's own `<style>` block, written after the injected app stylesheets so it wins by cascade order, and using `!important` so it wins regardless of specificity too:
```css
body *, body { visibility: visible !important; }
```
This neutralizes both global rules inside the isolated iframe document without touching the global stylesheets themselves (which are still needed, unmodified, for every other print flow in the app that doesn't use this iframe technique).

## 5. Root cause #4 — leftover empty wrapper creates a gap between logo and patient details

**Symptom (third regression, screenshot-reported):** A large blank vertical gap appeared between the hospital logo and the "Patient Name" row.

**Structural cause:** `PrintPatientDetailsComponent`'s template has two *sibling* top-level nodes:
```html
<div class="col-12">
  <div class="print-header">
    <div class="profile-image-container">
      <print-image *ngIf="customerSiteImage?.length" ...></print-image>
    </div>
  </div>
</div>
<!-- sibling, not nested inside the above -->
<div class="patient-grid patient-border"> ... Patient Name / MPI / etc ... </div>
```
The print code does:
```ts
const header = clone.querySelector("app-print-patient-details .print-header");
header?.remove();
```
This removes only the inner `.print-header` div — but its **parent** (`<div class="col-12">`) is left behind in the clone, now completely empty. That empty `<div class="col-12">` still carries whatever grid/padding rules apply to `.col-12`, producing a visible blank block sitting directly above `.patient-grid` in the body.

**Fix:** After removing the header node, also remove its parent if it has become childless:
```ts
const headerWrapper = header?.parentElement;
header?.remove();
if (headerWrapper && !headerWrapper.hasChildNodes()) {
  headerWrapper.remove();
}
```
Applied in both `procedure-summary.component.ts` and `pac-print-out.component.ts`.

## 6. Class-name collision — two different elements are both called `.print-header`

**Trap to watch for:** `.print-header` is used at **two different nesting levels**:
- **Outer** — in `procedure-summary.component.html` / `pac-print-out.component.html`, a wrapper `<div class="col-12 card print-header">` (or similar) wraps the **entire** `<app-print-patient-details>` component (logo **and** the patient-details grid together).
- **Inner** — inside `print-patient-details.component.html` itself, `<div class="print-header">` wraps **only** the logo (`.profile-image-container`).

`document.querySelector('.print-header')` (unscoped) returns the **first match in document order**, which is the **outer** wrapper — i.e. logo + patient details combined. If that whole block were pulled into the repeating `<thead>`, the patient-details grid would repeat on every page too, which is never part of the reported bug shape and would be an unwanted scope change.

**Fix:** Scope the selector to the *inner* element specifically:
```ts
const header = clone.querySelector("app-print-patient-details .print-header");
```
This targets only the logo block inside the child component, leaving the patient-details grid in the body (printed once, in normal flow) — exactly matching the reported bug's scope.

## 7. Porting the fix to a component with no existing footer

`PacPrintOutComponent` had the identical `window.print()` bug, using the same shared `PrintPatientDetailsComponent` for its header — so it inherits the exact same root causes #1–#5 once the pattern is ported. Watch for these differences when porting to any new component in a similar state:

- **No footer originally exists** — no `customerPrintFooterImage` field, no `getProfilePhoto()`, no footer markup. A component that already has a footer (`ProcedureSummaryComponent`) has all of this already.
- **A `.print-only`-style toggle** (`display:none` on screen / `display:block !important` in print, via its own `@media print` block) on the wrapper around `<app-print-patient-details>`, instead of always rendering it. This still works correctly with the iframe technique because `iframe.contentWindow.print()` triggers a real `@media print` evaluation inside that iframe document.

**Porting steps:**
1. Port the iframe + `<table>` print technique into `print()`/`printPage()` (§10a).
2. If no footer exists yet, add the image fields and loader (`customerSiteImage`, `customerPrintFooterImage`, `getAllCustomerSiteImage()`, `getProfilePhoto()`), mirroring an existing component that already has one.
3. Add `AppGlobalConstant.GET_CUSTOMER_SITE_LOGO` handling in `onResult()` if not already present.
4. Add a `.print-footer` block to the template, using the same `print-image`/`LtPrintImage` component, placed as a sibling right after the main content panel (still inside `.layout-invoice-content`).
5. Wire footer extraction into `print()` (`<tfoot>`, `position: fixed; bottom: 12mm`, `40mm` body padding-bottom reserved) — identical pattern to an already-fixed sibling component.

## 8. On-screen visibility is per-component — do not conflate it across components

This is explicit and easy to get backwards — **different components can intentionally behave differently on the live screen**, independent of their print behavior:

| Component | Header on screen | Footer on screen |
|---|---|---|
| `ProcedureSummaryComponent` | Always visible (no screen-hiding rule) | **Always visible** (no screen-hiding rule) — the user explicitly wanted the footer and header kept visible on the live screen |
| `PacPrintOutComponent` | Hidden on screen via `.print-only { display: none }`, shown only in `@media print` | Hidden on screen via `.print-footer { display: none }` (added), shown only in `@media print` — the user explicitly wanted the footer hidden on screen and shown only while printing |

**Do not copy a `.print-footer { display: none }` screen-hiding rule from one component onto a sibling component without checking that sibling's own intended on-screen behavior first.** Each component's on-screen visibility is a deliberate, per-component choice, not a shared convention — this was tried once and explicitly reverted per user direction.

**Why an empty box can appear on the live screen:** if `.print-footer` has no screen `display:none` rule (unlike `.print-only`, which has one), and the image field (e.g. `customerPrintFooterImage`) hasn't loaded yet or is empty, an `else emptyFooter`-style template branch can render a bordered, empty placeholder box — visible on the live page at all times. Fix by adding the screen-hiding rule (table above), with a matching `display: block !important` inside `@media print` as a fallback safety net.

## 9. Print-layout cleanup — borders, spacing, content clipping

Independent of the header/footer mechanics, print output can have pre-existing layout issues that are only visible once printing actually renders real content (not introduced by the header/footer fix itself, but surfaced by it):

### 9a. Content silently clipped at page bottom
**Root cause:** a block-level wrapper (e.g. `.border-bluegray-200`) with `overflow: hidden !important; max-height: 100% !important` applied even in print. `max-height: 100%` in a print/page-broken flow context is unreliable (percentage often resolves against an undefined/zero parent height), and combined with `overflow: hidden`, this **silently clips** trailing list items instead of letting the block flow to the next page.
**Fix:** In `@media print`, change to `overflow: visible !important; max-height: none !important` (both on the wrapper and its child list), relying solely on `page-break-inside: avoid` to keep blocks intact across page boundaries — never truncating content.

### 9b. Too many heavy borders
**Root cause:** every section block drawing its own full box border, plus an outer card/theme wrapper adding a further border/shadow layer — multiple visual layers of boxing stacked.
**Fix (in `@media print`):**
- Each inner block: `border: 0 !important; border-bottom: 1px solid #e0e0e0 !important` (light divider only, no box), with `:last-child` removing even that.
- The single surrounding container: `border: 1px solid #d9d9d9 !important; border-radius: 4px !important` — this becomes the *one* visible border.

### 9c. Excess spacing/margins
**Fix (in `@media print`):** tighten internal panel padding and utility-class margins (`.mt-2` / `.pt-3` / `.p-2`, etc.) — all scoped to print only, screen view untouched.

### 9d. Gap between header logo and patient details (layout tuning, on top of the fix in §5)
**Fix:** reduce the iframe-injected `.print-header` top padding if the reference value (e.g. `12mm`, sized for a simpler single-purpose header) is excessive once stacked with `PrintPatientDetailsComponent`'s own internal spacing — e.g. down to `6mm` plus a small `padding-bottom`.

**All of §9's fixes must be scoped inside `@media print` in the component's own `.scss` file — the on-screen (non-print) appearance must stay untouched.**
