# Newer fixes from PrintOrderComponent

Part of the `browser-print-header-footer` skill; read [SKILL.md](../SKILL.md) first.

## Contents

- [14. Newer fixes — learned from `PrintOrderComponent`'s independent port](#14-newer-fixes--learned-from-printordercomponents-independent-port)
  - [14a. Footer: plain flow inside `<tfoot>`, not `position: fixed`](#14a-footer-plain-flow-inside-tfoot-not-position-fixed)
  - [14b. Wait for async-loaded content before cloning](#14b-wait-for-async-loaded-content-before-cloning)
  - [14c. `box-decoration-break: clone` on content that may fragment across a page](#14c-box-decoration-break-clone-on-content-that-may-fragment-across-a-page)
  - [14d. A PrimeFlex utility class can out-specificity a plain `!important` override](#14d-a-primeflex-utility-class-can-out-specificity-a-plain-important-override)
  - [14e. `display: flex` can be split across a page break by Chrome's print engine](#14e-display-flex-can-be-split-across-a-page-break-by-chromes-print-engine)
  - [14f. Shrink-to-fit sizing to keep content on one printed page](#14f-shrink-to-fit-sizing-to-keep-content-on-one-printed-page)
  - [14g. No outer `.print-header` wrapper in every component](#14g-no-outer-print-header-wrapper-in-every-component)

## 14. Newer fixes — learned from `PrintOrderComponent`'s independent port

`PrintOrderComponent` (`.../case-sheet/casesheet-component/print-order/print-order.component.ts`)
ported this exact pattern independently, after the original two components, and its code comment
explicitly cites the earlier RCA by name — confirming this is one shared, reusable technique, not
three unrelated implementations. Its port fixed/refined several things the earlier two
components' version did not need to handle (different content shape, more async-loaded images,
tighter one-page fit requirement). These refinements supersede the equivalent parts of §2–§10 for
any **new** port — apply them from the start rather than hitting the same issues again.

### 14a. Footer: plain flow inside `<tfoot>`, not `position: fixed`
The original pattern (§2, §10a) pins the footer with `position: fixed; bottom: 12mm`. The newer
implementation instead leaves the footer in normal flow inside the `<tfoot>` (`tfoot { display:
table-footer-group; }` — the semantically correct table-footer display value, vs. the original's
`table-row-group`) and styles `.print-footer` as a plain `display: flex` block with no
`position`. **When porting to a new component, prefer the flow-based `tfoot` approach** (it is
the more recent, battle-tested version) — reserve `position: fixed` only if a flow-based footer
is confirmed not to stay at the bottom of every page for that component's specific content shape.

### 14b. Wait for async-loaded content before cloning
`PrintOrderComponent.print()` wraps its entire body in `setTimeout(() => { ... }, 500)`. This
component loads the customer site/footer images and the user's signature image
asynchronously (`getAllCustomerSiteImage()`, `getUserSignature()` → `getSignatureImage()`) and
renders them into the DOM slightly after `ngOnInit`. Cloning `.layout-invoice-content`
synchronously, before those images attach, would capture empty/broken `<img>` tags in the clone.
**If a component's print content includes any asynchronously-loaded image (signature, site
logo, footer image, etc.), delay the clone/print build** until that content is confirmed
rendered — a fixed `setTimeout` is the pragmatic fix used here; a more precise fix (await the
actual image-load observable/promise) is preferable if the component's data flow makes that easy.

### 14c. `box-decoration-break: clone` on content that may fragment across a page
```css
.layout-invoice-content, .print-body {
  -webkit-box-decoration-break: clone;
  box-decoration-break: clone;
}
```
When a styled box (background, border, padding) is split across a page break, the default
`box-decoration-break: slice` can render the box's edges oddly at the break — only the piece on
each page gets drawn, so a bottom-page fragment can be missing its "closing" border/background
and a top-page fragment its "opening" one. `clone` makes each page's fragment render as if it
were its own complete, independent box (full border/background/padding repeated), which is what
a reader expects from a printed page boundary. Add this to any container in the print flow whose
content can legitimately span a page break with visible box styling.

### 14d. A PrimeFlex utility class can out-specificity a plain `!important` override
```css
/* PrimeFlex ships .mb-2/.mb-3 as Angular-encapsulated rules, e.g.
   .mb-2[_ngcontent-xxx] { margin-bottom: .75rem !important }.
   A class+attribute selector is MORE SPECIFIC than a lone class selector,
   so a plain override loses even with !important, regardless of source order. */
.mb-3.mb-3 { margin-bottom: 6px !important; }
.mb-2.mb-2 { margin-bottom: 4px !important; }
```
**Trap:** writing `.mb-3 { margin-bottom: 6px !important; }` in the print override `<style>`
block, placed *after* the app's injected stylesheets in source order, can still lose — because
Angular's view encapsulation compiles PrimeFlex's own `!important` utility rule to
`.mb-3[_ngcontent-xxx] { ... !important }`, and a class+attribute-selector combination beats a
bare class selector on specificity, independent of cascade order. `!important` only breaks ties
at equal specificity; it does not override a more specific selector.
**Fix:** repeat/combine the class selector (`.mb-3.mb-3`) to match or exceed that specificity,
rather than assuming source order or `!important` alone will win. Check this whenever a print
override for a PrimeFlex/utility class appears to have no effect despite being present in the
injected `<style>` block.

### 14e. `display: flex` can be split across a page break by Chrome's print engine
```css
/* A flex item (e.g. a right-aligned signature block) can render partially on
   one printed page and again on the next under display:flex, even with
   page-break-inside: avoid set. Switch to block flow for print. */
.flex.justify-content-end { display: block !important; }
.flex.justify-content-end > .text-center { margin-left: auto !important; width: fit-content !important; }
```
Chrome's print pagination does not reliably honor `page-break-inside: avoid` (or the signature
block's own page-break rules — see the sibling `.signature-block` rules in
`print-order.component.scss`) on a `display: flex` container — a flex item can still be split,
rendering half on each of two pages. **If a block that must never be split across a page
(signature, footer, a small info card) uses `display: flex` for alignment, switch it to block
flow (e.g. `margin-left: auto` for right-alignment) inside `@media print`**, and keep the
on-screen flex layout untouched.

### 14f. Shrink-to-fit sizing to keep content on one printed page
```css
body { font-size: 12px; line-height: 1.3; }
h4 { margin: 6px 0 4px 0 !important; font-size: 14px; }
td[style] { padding: 4px 8px !important; }
```
When a component's print content (header + patient details + orders + a checklist + a
signature) is expected to fit on one page, reducing base font size/line-height and tightening
heading margins and inline-styled table-cell padding inside `@media print` — scoped the same way
as §9's border/spacing cleanup — is a legitimate, low-risk way to reclaim vertical space, as long
as it stays inside the print-only style block and does not touch on-screen sizing.

### 14g. No outer `.print-header` wrapper in every component
§6's class-name collision trap (an outer `.print-header` wrapping both logo and patient details,
vs. an inner one wrapping only the logo) assumes an outer wrapper exists. `PrintOrderComponent`'s
own template has no such outer wrapper — its `print()` still scopes the selector to
`"app-print-patient-details .print-header"` for consistency with the other two components, even
though the unscoped case would be harmless here. **Keep the scoped selector as the default even
when you've confirmed no collision exists for the current component** — a future template change
could introduce one, and the scoped form costs nothing when there's no collision to avoid.

---

**Source:** Converted from `print-header-footer-detailed-analysis-imp.md` (Redmine #49419 RCA —
`ProcedureSummaryComponent` / `PacPrintOutComponent`, reference `NonOtProcedureReportComponent`).
Updated 2026-10-13 with §14's fixes, found by reading `PrintOrderComponent` /
`PrintOrderModelComponent` — a third, independent, later port of the same pattern, confirming
this is shared/common print functionality across the app rather than a one-off. The original RCA
document remains the fuller incident narrative if needed; this skill is its distilled,
agent-loadable, now multi-implementation form.
