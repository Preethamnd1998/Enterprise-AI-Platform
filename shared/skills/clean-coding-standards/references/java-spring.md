# Java + Spring Boot

Stack: Java 21, Spring Boot 3.3, Lombok, Maven. Reference services: `core-service` (PostgreSQL/JPA),
`ipd-clinical-service` (MongoDB). Persistence rules are in [data-postgres-mongo.md](data-postgres-mongo.md).

## Contents

- House patterns to keep
- Naming
- Layers
- Injection, exceptions, logging, validation, transactions
- REST and OpenAPI
- Comments
- Tests and Maven

## House patterns to keep

- Package by feature: `<feature>/{controller,dto,mapper,service,service/impl,repository,query,enums}`
  (core-service `core/diet/`). Put a new class in the feature package, not in a global folder.
- Service interface plus `*ServiceImpl` in `service/impl`. Copy the interface naming that the feature
  package already uses (`IDietItemService` or `AllergyService`); do not mix both in one package.
- Exceptions: throw a subclass of the abstract `ApplicationException` (`NotFoundException`,
  `BadRequestException`, `AlreadyExistsException` in core-service `core/common/app/exception/`). The
  `@ControllerAdvice` maps it to the HTTP status. Do not add a new advice class.
- `@Transactional(readOnly = true)` on read methods.
- Native SQL as constants in the feature's `query/SQL.java`; JavaDoc on each JdbcTemplate repository method.

## Naming

| Item | Rule | Example |
|---|---|---|
| Class, interface, enum | PascalCase noun | `DietOrderService` |
| Method | camelCase verb | `findActiveOrdersByEncounter` |
| Constant | `private static final` UPPER_SNAKE | `MAX_PAGE_SIZE` |
| Package | lowercase, correct spelling | `license`, not `lisence_mgmt` |
| DTO | `<Thing>Request` in, `<Thing>Response` out; else the suffix the package uses (`Dto` or `DTO`, one only) | `DietItemRequest` |
| Exception | `<Problem>Exception` | `OrderAlreadyBilledException` |
| Boolean | `is/has/can/should` | `isBillable()` |

## Layers

- Controller: HTTP only. Read the request, call one service method, return `ResponseEntity<T>` with a
  concrete `T` (not `<?>`). No business logic, no repository calls.
- Service: business rules and transactions. Split a service that grows unrelated operations.
- Repository: persistence only. No business rules.
- Mapper: entity ↔ DTO. Use the Lombok `@Builder` or named setters, not long positional constructors
  full of `null`.

```java
// Bad: field injection, swallowed error, generic exception, wrong status
@Autowired DietItemService service;
@PostMapping
public ResponseEntity<?> save(@RequestBody DietItemPostDto dto) throws Exception {
    try { return new ResponseEntity<DietItemGetDto>(service.save(dto), HttpStatus.CREATED); }
    catch (Exception e) { return new ResponseEntity<>(null, HttpStatus.CREATED); }
}

// Good
@RestController
@RequiredArgsConstructor
@RequestMapping("/diet-items")
public class DietItemController {
    private final DietItemService dietItemService;

    @PostMapping
    public ResponseEntity<DietItemResponse> create(@Valid @RequestBody DietItemRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(dietItemService.create(request));
    }
}
```

## Injection, exceptions, logging, validation, transactions

- **Injection:** constructor injection with `private final` fields and `@RequiredArgsConstructor`.
  Do not add `@Autowired` fields. When you change a class that uses them, you can leave the old fields;
  new dependencies go in the constructor.
- **Exceptions:** never an empty `catch`. Never `throw new Exception(...)` or `throws Exception`.
  Wrap with the cause: `throw new BadRequestException("Invalid ward " + wardId, e);`.
  Do not use exceptions for normal flow (use `Optional` or a boolean check).
- **Logging:** `@Slf4j` with `{}` placeholders. `log.info("Order {} billed for encounter {}", orderId,
  encounterId);` Not string concatenation, not `System.out`, not `printStackTrace()`. Log an error once,
  where you handle it. Levels: `error` = action failed, `warn` = recovered, `info` = business event,
  `debug` = detail. No logging inside tight loops. No patient data, tokens or full payloads.
- **Validation:** `@Valid` on each `@RequestBody`; Bean Validation (`@NotNull`, `@Size`, `@Pattern`) on
  the DTO fields. Business rules (for example "an order cannot be cancelled after billing") go in the service.
- **Transactions:** on the service method, not the controller. Keep them short; no HTTP, Feign or
  Kafka calls that wait inside a DB transaction when you can do them after the commit.
- **Optional:** return type only; never a field or a parameter. Never call `get()` without a check;
  use `orElseThrow(() -> new NotFoundException(...))`.
- **Collections:** return `List.of()` / an empty list, never `null`. Do not expose a mutable internal list.

## REST and OpenAPI

- Resource paths in plural kebab-case nouns: `GET /diet-orders/{id}`, `POST /diet-orders`.
- Status codes: 200 read/update, 201 create, 204 no body, 400 validation, 404 not found, 409 conflict.
- Paginate list endpoints (`pageNo`, `pageSize`; see the `pagination` skill).
- Never return an entity or a Mongo document; return a DTO.
- For a new or changed public endpoint, add springdoc `@Operation(summary = …)` and `@ApiResponse` for
  the error codes when the service has springdoc on its classpath; else document it in JavaDoc.
- Keep the contract: add optional fields; do not rename or remove fields that a UI or service uses.

## Comments

```java
/**
 * Cancels an unbilled diet order.
 *
 * <p>Billed orders cannot be cancelled; billing raises a credit note instead (#55120).
 *
 * @param orderId id of the diet order
 * @return the cancelled order
 * @throws BadRequestException when the order is already billed
 */
public DietOrderResponse cancel(Long orderId) { … }
```

JavaDoc on public service methods, public APIs and non-obvious repository queries. A one-line `//`
comment for a business rule or workaround, with the ticket id. No JavaDoc on getters or obvious methods.

## Tests and Maven

- JUnit 5, Mockito, AssertJ. Name tests by behaviour: `cancel_whenBilled_throwsBadRequest` (use the
  style of the test class you add to).
- Use the Spring Boot managed versions; add no explicit version that the parent already manages.
  Give a reason in the MR for each new dependency.
