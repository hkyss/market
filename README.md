# market

Online store for musical equipment. Next.js 16 full stack on PostgreSQL 17, run locally through [`devctl`](https://github.com/hkyss/devctl) + Docker Compose.

## Quick Start

```bash
cp .env.example .env
devctl make setup
devctl up
devctl make db-migrate
devctl make db-seed
```

```text
http://market.localhost
```

## Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16, React 19, TypeScript |
| Database | PostgreSQL 17 with `pg_trgm` and `unaccent` |
| Data access | Drizzle ORM |
| Auth | Better Auth |
| Styling | Tailwind v4 tokens + Radix primitives |
| Objects | MinIO (S3-compatible) |
| Tests | Vitest (unit + integration), Playwright |

## Layout

```text
apps/app/(storefront)   customer-facing routes
apps/app/(admin)        back office routes
apps/src/modules/<name> vertical modules: domain, application, infrastructure, ui
apps/src/ui             design system; depends on no business module
apps/src/i18n           interface dictionaries
apps/drizzle            generated migrations
apps/tests              integration and end-to-end suites
```

A module is imported only through its `index.ts`. ESLint rejects reaching into another module's layers; `infrastructure/schema` is exempt because tables reference each other by foreign key.

## Commands

```text
devctl make verify       smoke + lint + format check + typecheck + test
devctl make db-migrate   apply migrations
devctl make db-seed      reset and load the sample catalog
devctl make db-generate   generate a migration from the schema
devctl make queue        run the outbox worker
```

## Documentation

- Domain language: [CONTEXT.md](CONTEXT.md)
- Decisions: [docs/adr/](docs/adr/)
- Local operations: [docs/operations/local-development.md](docs/operations/local-development.md)

## License

MIT — see [LICENSE](LICENSE).
