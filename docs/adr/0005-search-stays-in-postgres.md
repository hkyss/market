# 0005. Search stays in Postgres, with no provider port

## Status

Accepted. Narrows the design sketched during planning, which assumed a `SearchProvider` port from day one.

## Context

Product search has to tolerate misspelled instrument names, rank by relevance, and combine freely with faceted filters and price ordering — all in one request.

The planning discussion assumed an external engine would arrive eventually, so search would sit behind a `SearchProvider` port with a Postgres implementation first and Meilisearch later.

Building it revealed the cost of that seam. A provider that owns text matching can only return a ranked set of product ids; filtering, faceting and price ordering stay in SQL. Every search request then becomes two round trips, the id set has to be passed back into the query as `id = ANY(...)`, and Postgres loses the ability to combine the text predicate with the filter predicates under one plan. The current shape is a single statement over a `tsvector` column kept current by a trigger, with `pg_trgm` for typo tolerance — indexable, and measurably cheaper.

## Decision

Keep search inside the catalog repository as SQL. Do not introduce a `SearchProvider` port until a second implementation actually exists.

This is the same rule applied elsewhere in this codebase: `ShippingRateProvider` is a port because rate rules and a carrier API are genuinely interchangeable; payment has no port with only one implementation; search has none either.

The seam, when it is needed, is documented rather than built: an external engine would replace `buildPredicates`' text clause and the ordering in `orderBy`, taking over relevance while filters and facets remain in Postgres. Nothing else in the module would move.

## Consequences

Positive:

- One statement per search, planned as a whole, with both indexes available.
- No id list to marshal, and no second datastore to keep in sync.
- No interface whose shape is guessed from a provider nobody has integrated.

Negative:

- Adopting an external engine later is a change inside the repository, not a new class beside it.
- Relevance is limited to what `ts_rank` and trigram similarity express; synonyms and typo tolerance beyond one or two characters need the external engine.
- Search cost grows with the catalog on the same database that serves orders.
