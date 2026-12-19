# PostgreSQL + JPA, MongoDB

Reference services: `core-service` (JPA, JdbcTemplate, Flyway), `ipd-clinical-service` (MongoTemplate,
Mongock). Detail: `shared/standards/backend/entity.md`, `repository.md`, `sql-query.md`, `db-migration.md`.

## PostgreSQL + JPA

**Entities**

- `@Table(name = "snake_case")`, `@Column(name = "snake_case")`, ids by the table's existing strategy.
- Use `@Getter`/`@Setter` on new entities, not `@Data`: `@Data` makes `equals`/`hashCode`/`toString` read
  lazy relations. If you write `equals`/`hashCode`, base them on the id only.
- Relations are `LAZY` by default; add `EAGER` only with a reason. Cascade only to children that the
  parent owns. Avoid two-way relations unless both sides need them.
- `nullable = false`, unique constraints and foreign keys in the migration, not only in Java.

**Queries**

- Avoid N+1: fetch join, `@EntityGraph`, or one query with `IN (:ids)`, not a query in a loop.
- Select only the columns you need (projection or DTO query) for lists and reports.
- Page every list that can grow (`Pageable`, `LIMIT/OFFSET`).
- Parameters always: `:wardId` / `?`. Never concatenate user input into SQL.
- Native SQL only when JPQL cannot do it or is slow; put it in the feature's `query/SQL.java` with a
  comment that says what it returns and why it is native.
- Check `EXPLAIN` for a new query on a large table and add an index for its filter columns.

**Flyway**

- Next free version: `V<n>__Verb_object.sql` (`V437__Add_diet_order_cancel_reason.sql`); views and
  functions as `R__<name>.sql`. Never edit a migration that has run in any environment.
- Backward compatible: add nullable columns or columns with a default; drop or rename only after no
  released code uses the old column.
- Data fixes are scripts for approval, not migrations, unless the ticket says so.

```sql
-- Good: safe, re-runnable, named constraint
ALTER TABLE diet_order ADD COLUMN IF NOT EXISTS cancel_reason VARCHAR(255);
CREATE INDEX IF NOT EXISTS idx_diet_order_encounter_status ON diet_order (encounter_id, status);
```

## MongoDB

**Documents**

- Design for the read: embed data that is read with the parent and is bounded; reference data that
  grows without limit or that another module owns.
- No arrays that grow without limit (audit trails, messages): use a separate collection.
- Collection names in snake_case. Follow the module's pattern: clinical events share
  `clinical_event_data_store` with an `eventIdentifier` field; keep that pattern for new event types.
- Use correct BSON types: dates as `Instant`/`Date` in UTC, not strings; money in the service's documented
  type.

**Queries and updates**

- `MongoTemplate` with `Query`/`Criteria` is the house style; repositories for simple finds.
- Add a projection (`query.fields().include(...)`) when you need few fields.
- Bound each list (`limit`, page) and make sure an index covers the filter and sort fields
  (`@CompoundIndex` or a Mongock change unit).
- Targeted updates (`Update.set`, `$push`) instead of read-modify-save of the whole document, when
  two users can change the same document.
- Follow the soft-delete field that the collection already uses (`isActive`, `status`).

```java
// Good: bounded, projected, indexed fields
Query query = Query.query(Criteria.where("encounterId").is(encounterId).and("isActive").is(true))
        .with(Sort.by(Sort.Direction.DESC, "createdOn"))
        .limit(MAX_EVENTS);
query.fields().include("eventIdentifier", "createdOn", "status");
```

**Schema change**

- Mongock `@ChangeUnit(id = "00NN-<what>", order = "00NN")` for indexes and data shape changes.
- Old documents must still read: give new fields a default in Java, do not rename fields in place.

## Caching

- Cache only when the read is hot and the data changes rarely; set a TTL and an eviction on each write
  path. For Settings data use the `settings-redis-indexeddb-cache` skill.
