---
name: menu-icon-design
description: "Creates Lifetrenz menu icons (individual SVGs, optional sprite, preview sheet, ZIP, README) in the existing FDM / Settings-gear illustrated style: 40x40 viewBox, approved blue/green/yellow palette, transparent background, validated against the reference icons. Use when asked to design, add, redo or review a menu icon, an icon pack or an SVG sprite for any Lifetrenz module (Support, FDM, Billing, Inventory, Procurement, Clinical, LMS)."
---

# Lifetrenz Menu Icon Design

**Extend the existing icon family; never invent a new one.** One application, one icon family:
same dimensions, palette, illustration style, artwork proportions, density and alignment in every
module. Only the illustrated subject changes with the menu function.

Full standard (v1.0, the source of truth): [references/design-standard.md](references/design-standard.md).
Colour/dimension reference asset: [references/settings-gear.svg](references/settings-gear.svg).

## Hard rules (check every icon against these)

| Rule | Value |
|---|---|
| File | standalone SVG, `width="40" height="40" viewBox="0 0 40 40"`, lowercase kebab-case name (`all-tickets.svg`) |
| Background | transparent |
| Artwork size | about 32-36 px of the 40 px canvas, centred, not touching edges |
| Primary colours | blue `#3865D0`, green `#009345`, yellow `#FFBA00`, accent green `#00AC47` |
| Supporting (sparingly) | `#FFFFFF`, `#75C9E8`, `#C8DDF1`, `#F4C59B` |
| Colour balance | blue dominant, green strong secondary, yellow accent only; never one colour for the whole icon |
| Style | small, colourful, semi-illustrated: main object + supporting element + small details + layered shapes + subtle highlights |
| Forbidden | Font Awesome / Material / Lucide / monochrome / emoji art, heavy shadows, many gradients, rasters, external URLs or fonts, colours outside the palette |

## Steps

1. **Inspect the references first** (mandatory): the FDM menu icons (primary style reference), the
   Settings gear `references/settings-gear.svg` (colour and dimension reference) and the existing
   Support menu SVGs. Find them in the UI repo's assets; if they are not reachable, ask the user for the
   path instead of guessing. Do not redraw the reference icons; the Settings icon is reused as supplied.
2. **List the menu items** and pick the clearest object per function (the standard's table is
   a design hint, not mandatory drawings: Dashboard = small dashboard with coloured panels, Reports =
   document with analytics chart, Assign = two users with arrows, Masters = layered data stack).
3. **Draw each icon** with native SVG shapes and paths, explicit HEX fills, meaningful IDs. Match the
   FDM icons' detail level, outline thickness and highlight treatment; do not mix a detailed icon with a
   simple two-line one.
4. **Validate the files**: `node shared/skills/menu-icon-design/scripts/validate-icons.mjs <dir-or-files>`
   (checks viewBox, size, palette, external refs, rasters, background, bounding box). Fix every failure.
5. **Visual comparison (mandatory)**: build a preview sheet with the FDM reference icons, the Settings
   gear and all new icons at the same rendered size (40 x 40 px), open it in Chrome and look. Revise any icon
   that looks too large, small, simple, detailed or off-style. Dimensions alone never approve an icon.
6. **Deliver**: individual SVGs, a sprite only if requested (reusable `<symbol>` per icon with unique IDs,
   defs included, a *visible* preview grid in the root SVG, opens directly in Chrome, works via
   `<use href="sprite.svg#id"/>`; a hidden-symbols-only sprite is not acceptable), the preview sheet,
   a ZIP of everything and a short README (filenames and usage).

## Done when

Every item of the standard's section 8 checklist is ticked, the preview sheet shows the new icons as
members of the same family as the FDM icons, and the validator passes. Say plainly which checks were
run and which were not (for example, Chrome comparison skipped).
