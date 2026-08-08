# 0003. One Next application, admin as a route group

## Status

Accepted.

## Context

The project needs a storefront and a full back office. The skeleton requires exactly one preset in `apps/`, and its Compose gateway proxies to a single Node service.

## Decision

One Next.js application. The storefront lives in the `(storefront)` route group, the back office in `(admin)`, sharing the domain layer, the database schema, the authentication, and the design tokens.

Business code is organised as vertical modules under `src/modules/<name>/{domain,application,infrastructure,ui}`, each exposing only its `index.ts`. Reaching into another module's layers is rejected by ESLint rather than by convention. The exception is `infrastructure/schema`, because tables reference each other by foreign key and the database is one physical layer.

Rejected alternatives:

- **A separate `apps/admin`.** Cleaner isolation and IP-level lockdown, at the cost of breaking the skeleton's one-preset rule, a second Node service, a second build and lint surface, duplicated authentication, and a shared domain pushed into `packages/`.
- **An off-the-shelf admin.** Large CRUD saving, but it imposes its own UI and data model, and orders, loyalty and faceted filtering would still be written by hand.

## Consequences

Positive:

- No duplicated types, validation, or authentication between the two surfaces.
- Route-level code splitting keeps admin code out of the storefront bundle.
- Storefront and admin cannot drift visually; they read the same tokens.

Negative:

- Admin and storefront deploy and scale together.
- Restricting the admin by network requires reverse-proxy rules on a path, not on a service.
