# 0001. PostgreSQL with JSONB product attributes

## Status

Accepted.

## Context

The catalog spans instruments, amplification, studio equipment and accessories. A guitar, a mixing desk and a patch cable share almost no characteristics, and operators must be able to add a characteristic without a migration. Filtering has to stay fast across arbitrary combinations of those characteristics, and search has to tolerate misspelled instrument names.

The skeleton shipped MySQL 9.

## Decision

Use PostgreSQL 17. Store product characteristics in a `jsonb` column on `product` with a GIN index, and keep their definitions in an `attribute_definition` table that operators edit.

Rejected alternatives:

- **EAV tables.** Filtering on N characteristics becomes N self-joins, and facet counts degrade further. A well-known performance anti-pattern.
- **Typed columns per category.** Fast and rigid: every new characteristic is a migration, which is precisely what the requirement excludes.
- **MySQL with generated columns.** JSON is not directly indexable; each filterable key needs its own generated column, which reintroduces the migration-per-attribute problem while losing trigram search.

## Consequences

Positive:

- One indexed predicate per filter dimension, no joins.
- `pg_trgm` gives typo tolerance and `tsvector` gives ranked full text without a second datastore.
- Adding a filterable characteristic is a row in `attribute_definition` plus a row in `category_filter`.

Negative:

- Values are not constrained by the database; the write path must validate them against the registry.
- Numeric range filters read through `->>` and a cast, so they miss the GIN index. Hot ones will need expression indexes.
- Diverges from the skeleton's MySQL default; the change was made in the skeleton too rather than carried as a permanent local patch.
