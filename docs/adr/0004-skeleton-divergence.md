# 0004. Divergence from the skeleton, and how it is kept in sync

## Status

Accepted.

## Context

This project was initialized from the `devctl` project skeleton. Infrastructure files are skeleton-owned and resynced by `devctl make skeleton.update`; a local edit to one of them produces a merge conflict on every future update.

The project needs PostgreSQL, an S3-compatible object store, and a Node queue worker. The skeleton shipped MySQL, no object store, and a PHP-only worker.

## Decision

Change the skeleton rather than patch the project. Every infrastructure change was applied upstream in the same form:

- `postgres:17` with `pg_trgm` and `unaccent` replaces `mysql`.
- `minio` is added, with `PORT_S3` and `PORT_S3_CONSOLE` under `devctl` port management.
- `queue-node` runs alongside the PHP `queue`; the active preset selects one. The PHP worker was not removed, because the skeleton still serves PHP presets.
- Application services read `.env` through `env_file`, so project-specific variables need no per-project edit to `compose.yml`.

Four pre-existing defects were fixed upstream at the same time: a blanket `*.sql` ignore that would have silently dropped every Drizzle migration; a `queue` service whose duplicated environment block had already diverged from `php`; an unconditional `Connection: upgrade` header in the Next nginx configuration; and a `tools` service that exited on every `up`. `skeleton.init` itself was broken and could not complete on a pristine template, because its leftover-marker self-check flagged the marker grammar documented in `docs/architecture/overview.md`.

`.presets/laravel` and `.presets/legacy` were deleted from this project: the stack is chosen and switching would only ever destroy work.

## Consequences

Positive:

- `skeleton.update` stays conflict-free for infrastructure.
- Other projects built on the skeleton get the same fixes.

Negative:

- The skeleton's default database changed for every project that adopts the new version.
- This project can no longer switch presets, which the skeleton otherwise supports. `install-preset` now refuses to overwrite an `apps/` that holds project code, so the loss is explicit rather than silent.
