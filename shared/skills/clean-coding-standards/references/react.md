# React (TypeScript, JSX/TSX, SCSS, tests)

No React repo was in the sampled set, so these are general conventions. When the target repo has its own
ESLint, Prettier or folder pattern, follow that first.

## Naming and files

| Item | Rule | Example |
|---|---|---|
| Component and its file | PascalCase | `PatientCard.tsx` |
| Hook | `use` + camelCase | `useDietOrders` |
| Props type | `<Component>Props` | `PatientCardProps` |
| Handler | `handle` + action inside, `on` + action as a prop | `handleCancel`, `onCancel` |
| Constant | UPPER_SNAKE | `MAX_ROWS` |
| Test | the repo's style, `.test.tsx` or `.spec.tsx` | `PatientCard.test.tsx` |

```
PatientCard/
    PatientCard.tsx
    PatientCard.module.scss
    PatientCard.types.ts      (only when types are shared)
    PatientCard.test.tsx
```

## Components and JSX

- Function components only. One job per component; move logic used twice into a hook.
- API calls in a `services/` module or a data hook, never in JSX.
- Typed props; no `React.FC<any>`; default values in the parameter list.
- Stable keys from data ids, not the array index.
- Pull complex conditions out of JSX into a named variable or a small component.
- Semantic elements: `<button>` for actions (not a clickable `<div>`), `<label htmlFor>` on inputs.

```tsx
// Good
export function PatientCard({ patient, onSelect }: PatientCardProps) {
    const isAdmitted = patient.status === PatientStatus.Admitted;
    return (
        <button type="button" className={styles.card} onClick={() => onSelect(patient.id)}>
            {patient.displayName}
            {isAdmitted && <AdmittedBadge />}
        </button>
    );
}
```

## Hooks and state

- Rules of Hooks: call hooks only at the top level.
- Compute derived values during render; do not copy them into state with `useEffect`.
- `useEffect` only to sync with something outside React; return a clean-up for listeners, timers and
  requests (`AbortController`); guard against a late response after the input changed.
- `useMemo`/`useCallback` only for a measured cost or a memoized child; not by default.
- Keep state as close as possible to where it is used. Server data in the repo's data library
  (React Query, RTK Query …), not in global UI state. Update state immutably.

## TypeScript and errors

- No `any`; use `unknown` and narrow. Type event handlers (`React.ChangeEvent<HTMLInputElement>`).
- Show loading, empty, success and error states. Catch async errors and show a user message; never
  `catch {}` with nothing in it. Use an error boundary around a route or a large widget.
- API base URLs from the environment config, never hard-coded.

## Styles

- The repo's styling system (CSS modules or SCSS); design tokens, rem sizes; no inline `style` except
  for values computed at run time; no `!important`.

## Comments

JSDoc on exported components and hooks when the props or the return value are not obvious; a `//`
comment for a business rule or a workaround, with the ticket id.

## Tests

- React Testing Library with Vitest or Jest (the repo's choice). Query by role and label, not by class.
- Test what the user sees: render, interaction, loading, error. Mock the service module, not `fetch`
  internals.
