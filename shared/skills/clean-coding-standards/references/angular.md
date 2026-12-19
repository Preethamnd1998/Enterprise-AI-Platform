# Angular (TypeScript, HTML, SCSS, spec.ts)

Stack: Angular 17, PrimeNG 17, TypeScript 5, Karma + Jasmine. Reference code: `core-ui-lib`
(`src/lib`, exported by `src/public-api.ts`), the shell apps (`ui/<app>/src/app/<module>`, for example
front-desk `src/app/front-desk-management`). Detail: `shared/standards/frontend/component.md`,
`service.md`, `custom-components.md`.

## Contents

- House patterns to keep
- Naming and files
- Components and templates
- TypeScript
- Services and RxJS
- Forms
- SCSS
- Comments
- Specs

## House patterns to keep

- Shared UI and shell code lives in core-ui-lib. Import it only from `'@lifetrenz/core-ui-lib'`; never copy
  a core-ui-lib file into an app. Change core-ui-lib only when necessary (a new version and a re-pin in
  each app).
- Standalone components for new code. Keep an NgModule feature as NgModule when you only change it.
- HTTP through the shared `ApiService` and the module's URL constant class. Keep this pattern in an
  existing feature; give new code typed results (see Services).
- Prettier: 4 spaces, single quotes, width 120, trailing commas. Run Prettier on the files you change
  only (front-desk files are often not formatted; do not reformat untouched lines).
- `--lt-*` CSS tokens (core-ui-lib `styles/lt-tokens.css`) and rem sizes.
- Contextual help on every screen: a new screen, or a screen whose UI you correct, gets page help (basic
  and full) by the `contextual-help` skill.

## Naming and files

| Item | Rule | Example |
|---|---|---|
| File | kebab-case + type | `diet-order-list.component.ts`, `diet-order.service.ts` |
| Class | PascalCase + type | `DietOrderListComponent`, `DietOrderService` |
| Selector | the app's lint prefix (`app-`; core-ui-lib: the prefix of its folder, `lt-`/`lifetrenz-`) | `app-diet-order-list` |
| Interface / type | PascalCase, no `I` prefix | `DietOrder`, `DietOrderStatus` |
| Constant | UPPER_SNAKE, `static readonly` | `static readonly GET_DIET_ORDERS = …` |
| Event handler | `on` + action | `onCancelOrder()` |
| Output | past-tense event | `orderCancelled = new EventEmitter<DietOrder>()` |

One responsibility per file: `.ts` logic, `.html` template, `.scss` style, `.spec.ts` tests, a models
file for shared types. Use `string`, `number`, `boolean`, never `String`, `Number`, `Boolean`.

## Components and templates

- A component shows data and sends user actions; a service holds API calls and business logic.
- Split a component that passes about 400 lines or has several unrelated sections.
- `changeDetection: ChangeDetectionStrategy.OnPush` for new presentational components.
- Typed `@Input()` and `@Output()`; no `EventEmitter<any>`.
- Template: no method calls or complex logic in bindings (use a pipe, a computed field or a signal);
  `trackBy` (or `@for … track`) on each list; labels on inputs; `aria-label` on icon-only buttons;
  no inline `style=""`; no `*ngIf`/`*ngFor` mix with `@if`/`@for` in one template.

```html
<!-- Bad -->
<div *ngFor="let o of getOrders()" style="margin:8px">{{ o.status == 1 ? 'Active' : 'Closed' }}</div>
<!-- Good -->
<div *ngFor="let order of orders; trackBy: trackByOrderId" class="order-row">{{ order.status | orderStatusLabel }}</div>
```

## TypeScript

- `strict` types: no new `any`. Type API results with an interface; use `unknown` and narrow when the
  shape is really unknown. Inside the `ApiCallBack` pattern, cast `result` once to its type at the top
  of the `case`.
- `const` by default, `readonly` for injected and fixed fields, `private` unless the template needs it.
- `?.` and `??` for null; no `!` non-null assertion without a reason in a comment.
- Remove `console.log`, unused imports and commented-out code in the lines you touch.

## Services and RxJS

```ts
@Injectable({ providedIn: 'root' })
export class DietOrderService {
    private readonly http = inject(HttpClient);

    /** Returns the active diet orders of an encounter, newest first. */
    getActiveOrders(encounterId: string): Observable<DietOrder[]> {
        return this.http.get<DietOrder[]>(DietApiConstant.GET_ACTIVE_ORDERS, { params: { encounterId } });
    }
}
```

- One service per feature area; typed request and response models; no duplicated API methods.
- No nested `subscribe`. Chain with `switchMap` (latest wins: search), `concatMap` (order matters: saves),
  `mergeMap` (parallel), `exhaustMap` (ignore repeats: submit button).
- Clean up each subscription: `takeUntilDestroyed(this.destroyRef)` in new code, or the `async` pipe.
  Keep the existing `ngOnDestroy` unsubscribe pattern in old components you only change.
- Handle errors on purpose (`catchError` with a user message through the existing toast/message service).

## Forms

- Reactive forms. In new forms use typed `FormGroup<…>` / `FormBuilder.nonNullable`.
- Build the form in one method; put reusable validators in a validators file; show a message for each
  validator; check `touched`/`dirty` before you show errors.

## SCSS

- Use `--lt-*` tokens and SCSS variables that exist; no new hex colours.
- All sizes in rem (`1rem` = 16 px), never px.
- Styles stay in the component file. No `::ng-deep` and no `!important` unless you must override a
  PrimeNG style; then scope it under the component class and add a comment with the reason.
- Max 3 levels of nesting.

## Comments

JSDoc on public service methods, `@Input`s whose meaning is not obvious, and complex RxJS pipelines.
A `//` comment for a business rule or a workaround, with the ticket id. No `// Optional` style comments
that repeat the type.

## Specs

- `*.spec.ts` next to the file, TestBed with `await TestBed.configureTestingModule(...)`. Do not use
  the deprecated `async(() => …)`; use `waitForAsync` or `async/await`.
- Test behaviour, not only "should create": inputs, outputs, form validation, service calls, error path.
- Name the `it` by behaviour or by the bug: `it('keeps page size when the filter changes (#56486)')`.
- Mock services with `jasmine.createSpyObj`; no real HTTP.
