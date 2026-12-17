# Lifetrenz Menu Icon Design Standard

**Version:** 1.0
**Applies to:** Front Desk Management (FDM), Support, Procurement, Inventory, Clinical, Billing, LMS and all Lifetrenz application modules.

## Contents

1. Design objective
2. Reference assets
3. Standard dimensions
4. Approved colour palette
5. Illustration style
6. SVG technical requirements
7. Naming convention
8. Visual quality validation
9. Master AI agent prompt
10. Rules for future AI agents

---

## 1. Design Objective

All Lifetrenz menu icons must follow one consistent visual language.

The existing Front Desk Management (FDM) menu icons and the supplied Settings gear SVG are the visual references.

New icons must look as though they belong to the same icon family.

### Required visual characteristics

- Colorful, illustrated, multi-element icons.
- Recognizable objects representing the menu function.
- Blue, green and yellow as the dominant colours.
- Small details, highlights and layered elements.
- Balanced proportions and consistent visual weight.
- Transparent backgrounds.
- Consistent sizing and alignment.

### Do not use

- Generic Font Awesome icons.
- Material Design outline icons.
- Lucide-style line icons.
- Monochrome icons.
- Plain emojis.
- Oversized illustrations.
- Heavy shadows or excessive gradients.
- Random colours outside the approved palette.

The objective is to maintain the existing Lifetrenz application identity.

---

## 2. Reference Assets

Every AI agent must inspect these reference assets before designing new icons:

1. Existing Front Desk Management menu icons (primary visual reference).
2. `SETTINGS gear.svg` (primary colour and dimension reference; copy in `settings-gear.svg` here).
3. Existing Support menu SVGs (secondary reference for consistency).

Do not redesign the reference icons. New icons must complement them.

---

## 3. Standard Dimensions

| Property | Standard |
|---|---|
| SVG viewBox | `0 0 40 40` |
| Canvas width | 40 px |
| Canvas height | 40 px |
| Preferred display size | 40 × 40 px |
| Background | Transparent |
| Aspect ratio | 1:1 |
| Alignment | Center |
| Format | SVG |
| Scaling | Maintain aspect ratio |

### Artwork proportions

The canvas and the visible artwork are two different things.

The actual illustration should occupy approximately 32–36 px of the 40 px canvas, depending on the shape.

Guidelines:

- Keep artwork visually centered.
- Avoid excessive empty space.
- Avoid touching the canvas edges.
- Maintain similar visual weight across all icons.
- Do not make one icon appear significantly larger than another.
- Use consistent optical sizing, not just identical SVG dimensions.

**Important:** Every icon must look approximately the same size when displayed next to FDM menu labels.

---

## 4. Approved Colour Palette

The following colours are extracted directly from the supplied Lifetrenz Settings gear SVG.

### Primary colours

| Colour | HEX | Usage |
|---|---|---|
| Primary Blue | `#3865D0` | Main objects, outlines and primary components |
| Primary Green | `#009345` | Secondary objects and highlights |
| Primary Yellow | `#FFBA00` | Small accents, indicators and decorative elements |
| Accent Green | `#00AC47` | Additional green details |

### Colour usage rules

- Blue should be a dominant colour.
- Green should provide a strong secondary colour.
- Yellow should be used as an accent.
- All three primary colours should be represented where appropriate.
- Maintain visual balance between colours.
- Do not use a single colour for the entire illustration.

### Supporting colours

Limited supporting colours are allowed when necessary to make the illustration recognizable:

- White: `#FFFFFF`
- Light blue: `#75C9E8`
- Light blue-grey: `#C8DDF1`
- Light warm neutral: `#F4C59B`

These are supporting colours, not replacements for the primary palette.

Avoid introducing unrelated bright colours.

---

## 5. Illustration Style

Use the Front Desk Management icons as the standard for illustration style.

### Preferred style

**Small, colorful, semi-illustrated vector artwork.**

Icons should contain a combination of:

- Main recognizable object.
- Supporting visual elements.
- Small decorative details.
- Layered shapes.
- Subtle highlights.
- Appropriate outlines.
- Balanced colour distribution.

For example:

| Menu | Recommended illustration |
|---|---|
| Dashboard | Small dashboard with multiple coloured panels |
| All Tickets | Document with ticket/check indicator |
| Raised by Me | User/profile with document |
| Assigned to Me | Checklist with assignment indicator |
| Assign / Unassigned | Two users with directional arrows |
| Reports | Document with coloured analytics chart |
| Settings | Original Lifetrenz Settings gear |
| Masters | Layered master-data/database illustration |

These are design concepts, not mandatory drawings. The AI agent should choose the clearest representation for each menu function.

### Illustration consistency

All icons must have:

- Similar level of detail.
- Similar visual density.
- Consistent outline thickness.
- Consistent highlight treatment.
- Consistent perspective.
- Consistent proportions.
- Consistent visual weight.

Do not mix a highly detailed illustration with a simple two-line icon.

---

## 6. SVG Technical Requirements

Every generated icon must be a valid, standalone SVG.

### Required structure

```xml
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="40"
  height="40"
  viewBox="0 0 40 40">

  <!-- Icon illustration -->

</svg>
```

### Technical rules

1. Use SVG paths and native SVG shapes.
2. Use explicit HEX colour values.
3. Keep the background transparent.
4. Avoid embedded raster images.
5. Avoid external URLs and dependencies.
6. Avoid external fonts.
7. Avoid unnecessary SVG metadata.
8. Keep the SVG lightweight.
9. Use meaningful IDs and filenames.
10. Ensure every icon renders independently in Chrome.

### SVG sprite requirements

If a sprite is generated:

- Include reusable `<symbol>` elements.
- Give every symbol a unique ID.
- Ensure referenced gradients and definitions exist.
- Include a visible preview grid in the root SVG.
- Ensure the sprite can be opened directly in Chrome.
- Ensure symbols can also be referenced using `<use>`.

Example:

```html
<svg width="40" height="40" viewBox="0 0 40 40">
  <use href="lifetrenz-support-menu-sprite.svg#dashboard"/>
</svg>
```

A sprite containing only hidden symbols is not acceptable as the final preview file.

---

## 7. Naming Convention

> **Lifetrenz runtime override:** the apps load `menu-icons/<identifierCode>.svg` and
> `applications/<identifierCode>.svg`, so a deployed icon must be named exactly the menu, submenu or
> application `identifierCode`. The kebab-case names below apply only to design drafts and examples.

Use lowercase kebab-case filenames.

Examples:

```text
dashboard.svg
all-tickets.svg
raised-by-me.svg
assigned-to-me.svg
assign-unassigned.svg
reports.svg
settings.svg
masters.svg
```

For future modules:

```text
patient-registration.svg
appointment-list.svg
new-appointment.svg
doctor-non-availability.svg
billing.svg
inventory.svg
procurement.svg
```

Use the same naming convention across all modules.

---

## 8. Visual Quality Validation

Before delivering an icon pack, the AI agent must validate every icon.

### Validation checklist

- [ ] SVG opens directly in Chrome.
- [ ] SVG has a 40 × 40 viewBox.
- [ ] Transparent background.
- [ ] Uses approved Lifetrenz primary colours.
- [ ] Illustration is recognizable.
- [ ] Artwork is centered.
- [ ] Artwork occupies an appropriate portion of the canvas.
- [ ] No excessive whitespace.
- [ ] No clipping or cut-off paths.
- [ ] Similar optical size to FDM icons.
- [ ] Similar visual weight to FDM icons.
- [ ] Consistent illustration style.
- [ ] No external dependencies.
- [ ] No unrelated colours.
- [ ] No generic outline icon substitutions.

### Mandatory visual comparison

The agent must create a preview sheet containing:

1. Existing FDM reference icons.
2. Existing Settings gear.
3. All newly generated icons.

Compare them at the same rendered size, preferably 40 × 40 px.

Do not approve icons based only on their SVG dimensions.

---

## 9. Master AI Agent Prompt

The following prompt can be reused in Claude, ChatGPT, Codex, Gemini or any other AI design/coding agent.

### SYSTEM / TASK INSTRUCTIONS

You are a professional UI icon designer working on the Lifetrenz Healthcare Enterprise Application.

Your task is to create new menu icons that strictly follow the existing Lifetrenz Front Desk Management (FDM) icon design language.

Before generating anything, inspect the existing FDM menu icons and the supplied Settings gear SVG.

Treat these assets as the source of truth.

**Design requirements:**

1. Generate colorful, illustrated vector icons.
2. Use the Lifetrenz approved palette:
   - Blue: #3865D0
   - Green: #009345
   - Yellow: #FFBA00
   - Accent Green: #00AC47
3. Use supporting light colours only where required.
4. Each icon must use a 40 × 40 SVG viewBox.
5. Keep artwork visually centered.
6. Maintain consistent visible artwork dimensions and optical weight.
7. Use layered illustrations, small details, highlights and recognizable objects.
8. Maintain a consistent illustration style across all generated icons.
9. Preserve the original Settings gear icon wherever it is required.
10. Do not use generic Font Awesome, Material, Lucide or monochrome icons.
11. Do not use emojis as the final icon artwork.
12. Do not introduce unrelated colours or visual styles.

**Technical requirements:**

- Deliver individual SVG files.
- Each SVG must work independently in Chrome.
- Use transparent backgrounds.
- Do not embed raster images.
- Do not use external dependencies.
- Generate a reusable SVG sprite if requested.
- Include a visible preview grid in the sprite.
- Keep all SVGs lightweight and production-ready.

**Quality requirements:**

Compare every newly generated icon against the existing FDM icons.

Check actual visible artwork size, alignment, colour balance, illustration complexity and visual weight.

If an icon looks too large, too small, too simple, too detailed or visually different from the FDM reference, revise it.

Do not consider the task complete until all icons look like members of the same Lifetrenz icon family.

**Deliverables:**

1. Individual SVG files.
2. Combined SVG sprite.
3. Preview sheet.
4. ZIP containing all assets.
5. Short README explaining filenames and usage.

---

## 10. Rules for Future AI Agents

The most important rule:

**Do not invent a new icon design system for Lifetrenz. Extend the existing one.**

Every new module must reuse the same:

- Dimensions.
- Colour palette.
- Illustration style.
- Artwork proportions.
- Visual density.
- Alignment.
- SVG technical standards.

Only the illustrated subject should change according to the menu function.

This ensures that Support, Front Desk, Billing, Procurement, Inventory and Clinical menus all look like parts of the same application.

---

**Final design principle:**

*One application. One icon family. Consistent colours, proportions and illustration style across every module.*
