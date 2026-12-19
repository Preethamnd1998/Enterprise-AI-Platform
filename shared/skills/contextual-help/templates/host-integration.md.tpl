# Wiring __SELECTOR__ into __SCREEN__

## 1. Import

```ts
import { __Pascal__HelpComponent } from './__PREFIX__-help/__PREFIX__-help.component';

@Component({
    // standalone host
    imports: [/* … */, __Pascal__HelpComponent],
})
```

For an NgModule host, add `__Pascal__HelpComponent` to the module's `imports`.

## 2. Page help: right end of the page or card header

```html
<div class="flex align-items-center justify-content-between">
    <div><!-- existing title block --></div>
    <div class="flex align-items-center gap-2">
        <!-- existing header actions -->
        <__SELECTOR__ topicKey="page"></__SELECTOR__>
    </div>
</div>
```

The "?" is the last item of the header, after the screen's own actions.

## 3. Section help: tabs, panels, steps, grids

```html
<!-- Tab: put the trigger in the tab header template -->
<p-tabPanel>
    <ng-template pTemplate="header">
        <span>Orders</span>
        <__SELECTOR__ topicKey="orders" [isCompact]="true"></__SELECTOR__>
    </ng-template>
</p-tabPanel>

<!-- Panel or fieldset -->
<p-panel>
    <ng-template pTemplate="icons">
        <__SELECTOR__ topicKey="history" [isCompact]="true"></__SELECTOR__>
    </ng-template>
</p-panel>
```

Add a topic for each section key in `__PREFIX_UPPER___HELP_CONTENT`.

## 4. Field tips: only for non-obvious fields

```html
<label for="dietType">
    Diet type
    <i class="pi pi-info-circle field-tip" pTooltip="Therapeutic diets need a dietitian review before serving." tooltipPosition="top"
        tabindex="0" aria-label="About diet type: Therapeutic diets need a dietitian review before serving."></i>
</label>
```

Style the tip with `color: var(--lt-ink-muted); font-size: var(--lt-font-label); margin-left: 0.25rem;`.
Import `TooltipModule` in the host. A field tip repeats the field's row in the full help "Fields" table in
one sentence; it never holds text that the help does not have.

## 5. Media

Put images and videos in `src/assets/help/__PREFIX__/` and reference them as
`assets/help/__PREFIX__/<file>` in the content file. Images: PNG or SVG, at most 1600 px wide, no
patient data visible.
