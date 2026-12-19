---
name: clean-coding-standards
description: "Lifetrenz clean-code conventions for writing or changing code: naming, structure, formatting, error handling, logging, typing and comments, with one short reference per stack (Java + Spring Boot, PostgreSQL + MongoDB, Angular, React). Use when writing, changing, refactoring or fixing any Java, TypeScript, Angular, React, HTML, SCSS, SQL, Flyway or MongoDB code, or adding or updating code comments and JavaDoc/JSDoc."
---

# Clean coding standards

Use this skill each time you write or change code. It tells you how code must look. It does not
change the workflow, the review or the tests.

## Order of authority

1. The target repo's own docs and lint config (`CLAUDE.md`, `README.md`, `.eslintrc`, `.editorconfig`,
   `checkstyle`/PMD rules).
2. The pattern that the neighbouring code in the same module already uses, when that pattern is clean.
3. This skill.

When the neighbouring pattern is poor, use this skill for new and changed lines only. Do not rewrite
code that the task does not touch.

Old code often has these patterns. They are poor: do not copy them into new lines.

- `@Autowired` fields, empty `catch`, `throw new Exception`, `System.out`, concatenated log text (Java).
- DTO suffixes mixed in one package (`Dto`, `DTO`, `Get…`, `Post…`); constants that are not `final`.
- `any`, `EventEmitter<any>`, untyped `FormGroup`, `String` in place of `string`, `console.log` (TS).
- Inline `style=""`, `::ng-deep`, `!important`, px sizes, commented-out code.

## Checklist

```
- [ ] 1. Find the stack of each file you change. Read ONLY the matching reference below.
- [ ] 2. Read one neighbour file of the same kind (controller, service, component …) and copy its shape.
- [ ] 3. Write the code by the core rules below and the reference.
- [ ] 4. Comment pass: add, update or remove comments and JavaDoc/JSDoc for what you changed.
- [ ] 5. Self-check: no unused imports or variables, no debug output, no magic values, lint clean.
```

| You change | Read |
|---|---|
| `*.java` controllers, services, DTOs, config | [references/java-spring.md](references/java-spring.md) |
| JPA entities, repositories, SQL, Flyway, Mongo documents or queries | [references/data-postgres-mongo.md](references/data-postgres-mongo.md) |
| Angular `*.ts`, `*.html`, `*.scss`, `*.spec.ts` | [references/angular.md](references/angular.md) |
| React `*.tsx`, `*.jsx`, hooks, `*.test.tsx` | [references/react.md](references/react.md) |

## Core rules (all stacks)

**Mandatory**

1. **Names tell intent.** Use full domain words (`admissionDate`, not `admDt`). Booleans start with
   `is`, `has`, `can` or `should`. Methods start with a verb. Use the same term for the same thing in
   the whole module.
2. **One job per unit.** A class, component, hook or method does one thing. Split a method when it
   needs a comment to say where its parts start.
3. **Small and flat.** Prefer methods of 30 lines or less and nesting of 3 levels or less. Use early
   returns (guard clauses) in place of deep `if`/`else`.
4. **No magic values.** Put literals with meaning in a named constant or an enum, in the module's
   existing constants file.
5. **Explicit, safe types.** No raw types in Java. No `any` in TypeScript unless the source type is
   really unknown; then use `unknown` and narrow it.
6. **Handle null on purpose.** Return an empty collection, not `null`. Use `Optional` as a Java return
   type only. Use `?.` and `??` in TypeScript; do not use `!` to silence the compiler.
7. **Do not hide errors.** Never catch and ignore. Catch only what you can handle; else let it go up to
   the central handler. Keep the original cause when you wrap an exception.
8. **Log safely.** Use the logger of the stack, never `System.out` or `console.log` in committed code.
   Never log passwords, tokens, or patient data (name, MRN, phone, clinical values). Log ids.
9. **Reuse first.** Search the module and the shared library (core-ui-lib, the common service
   packages) before you write a new helper, DTO or component.
10. **Keep the contract.** Do not change a public API, DTO field, event payload or DB column in a way
    that breaks an existing caller. Add; do not rename or remove.
11. **No dead code.** Remove unused imports, variables, methods and commented-out code in the lines
    you touch.
12. **No extra abstraction.** Do not add an interface, base class, factory or generic for one use
    case, unless the module already uses that pattern for this kind of class.

**Recommended**

- Prefer immutable data: `final` fields and locals in Java, `const` and `readonly` in TypeScript.
- Keep the scope of each variable and method as small as possible (`private` first).
- Do no work that the result does not need: no extra DB call, API call, loop or subscription.

## Comments and documentation

A comment tells **why** or a **business rule**, not what the next line does.

| Write a comment for | Do not write a comment for |
|---|---|
| A business rule (`// Discharged patients keep orders for 24 h (NABH rule)`) | What the code says (`// increment i`) |
| A non-obvious decision or workaround, with the ticket id (`// #56486: …`) | The change history (git has it) |
| A public API: JavaDoc/JSDoc with purpose, params, return, thrown errors | Each getter, setter or trivial method |
| A complex query, RxJS pipeline or state change | Commented-out code |
| Units, time zone and money type (`// paise, UTC Instant`) | Your name or the date |

When you change code, update the comment and the JavaDoc/JSDoc next to it in the same change. Remove a
comment that is no longer true.

## Never

- Never put credentials, keys or tokens in code or config; use the existing secret config.
- Never build SQL or Mongo queries by string concatenation with user input.
- Never return a JPA entity or a Mongo document directly from a REST endpoint.
- Never reformat lines that the task does not touch; it hides the real change in the diff.

## Related

- Detailed standards (read only when a reference points to them): `shared/standards/coding-standards.md`,
  `shared/standards/backend/`, `shared/standards/frontend/`.
- Tests: the `testing` skill and `shared/standards/testing/README.md`.
- Screen look: the UI style skill of the repo (lths-sandbox `fdm-ui-style`).
