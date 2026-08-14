# Domain Language

Terms used in this codebase. If code and this file disagree, one of them is wrong.

## Catalog

**Product** — what a customer reads about: name, description, images, SEO, specifications. Carries no price and no stock.

**Variant** — what a customer buys: SKU, price, stock, weight, dimensions. A Product always has at least one Variant; a Product with no options has exactly one. Price and stock exist nowhere else.

**Availability** — what a shopper is told about a Variant's stock: in stock, a specific count once it falls to the threshold configured in Settings, or out of stock. The raw stock number is never published; Availability is the only form in which it leaves the server.

**Attribute** — a named characteristic of a Product (scale length, pickup configuration, cable length). Values live in `product.attributes`; the definitions live in **Attribute Definition** and are managed by an operator, not by a migration.

**Attribute Definition** — the registry entry for one Attribute: key, type, unit, widget, whether it is filterable, comparable, and shown in specifications.

**Category** — a node in a single tree. A Product has one **primary category**, which owns its canonical URL and breadcrumb, and any number of **additional categories**, which only affect where it is found while browsing.

**Category Filter** — an operator's decision that a given Attribute appears as a filter in a given Category, with a chosen widget and position. Absent this record, an Attribute is not offered as a filter there.

**Filter Landing Page** — a fixed filter combination promoted to its own indexable URL with its own heading, copy, and SEO metadata. Every other combination lives in the query string and is not indexed.

**Facet** — the set of values still available for one filter dimension, with counts, computed under the current selection but ignoring that dimension's own selection.

## Identity

**User** — an authentication identity: credentials, sessions, role. Owned by the auth library. Never holds commercial data.

**Customer** — a commercial identity: addresses, orders, loyalty. Exists without a User so a guest can order. Linked to a User only after that email address is verified.

An Order always references a Customer, never a User. An administrator is a User with a staff role and buys through the same Customer as anyone else.

## Commerce

**Cart** — a server-side basket identified by an anonymous cookie token, so it survives a browser restart and is visible to staff when abandoned. The token belongs to one browser: a guest's basket does not follow them to another device, and only signing in merges it into the Customer's. Prices are recomputed on every read; the client never supplies one.

**Favorites** and **Comparison** — client-held lists for a guest, merged into the Customer's saved items on sign-in. Neither affects price or stock.

**Order** — an immutable record of a purchase. Item names, SKUs, prices, and every discount step are frozen at purchase; a later catalog edit never rewrites history.

**Adjustment** — one step of the price pipeline recorded on the Order. Negative for discounts, positive for surcharges.

**Price pipeline** — the fixed order in which money is decided: best applicable Promotion, then loyalty tier discount, then Promo Code, then Points redemption, then Shipping. Promotions do not stack with each other; the best one for the customer wins. Points and codes never pay for Shipping.

**Promotion** — one entity holding both an automatic pricing rule and its public page. A single active period governs the discount and the page together, so the storefront cannot advertise what the till will not honour.

**Promo Code** — a discount a customer types in. A separate lever from a Promotion, with its own redemption limits.

**Shipping Zone** and **Shipping Method** — an operator-configured country set and the rate rules available within it. Rate calculation sits behind a port, so a carrier API becomes a new implementation rather than a change to checkout.

Stock is decremented atomically inside the transaction that creates the Order. There are no reservations and no background release.

## Loyalty

**Loyalty Transaction** — an append-only ledger row: signed points, a reason, and an optional Order. The balance is a fold over these rows. Nothing updates a running total in place.

**Tier** — a status derived from rolling spend. It grants a discount percentage and a points earn multiplier. It is not a Promotion and does not compete with one.

## Content

**Article** — a dated, authored blog entry that appears in a feed.

**Page** — a standalone informational page addressed by slug. Never appears in a feed.

**FAQ Entry** — a question and answer pair inside a group. Has no URL of its own.

Contact details are store **Settings**, not content.

## Forms and reviews

**Form Submission** — one row for every enquiry, whatever its type. The payload shape is owned by a schema per type, so a new form is a schema plus a component.

**Review** — a rating and body written by a Customer, held in a moderation queue until approved. Marked as a verified purchase when the reviewer has a delivered Order containing that Product.

## Support

**Conversation** — one continuous exchange between the store and a single shopper. It belongs to a Customer when there is one and to an anonymous cart token otherwise, so a guest keeps their history until they sign in and it follows them.

**Message** — one entry in a Conversation, written either by the shopper or by a member of staff. Stored and ordered by the server; the realtime connection only delivers it sooner.

## Cross-cutting

**Money** — an integer count of minor units plus a currency code. Never a float, never a decimal string.

**Locale** — a language registered in the database. Content translations are edited in the admin; interface strings are dictionaries in the repository.

**Port** — an interface with more than one real implementation. There are two: `ShippingProvider`, where operator rate rules and a carrier API are genuinely interchangeable, and `MediaStorage`, backed by S3-compatible storage in the application and by an in-memory store in tests. Payment and search have none — each has a single implementation, and [ADR-0005](docs/adr/0005-search-stays-in-postgres.md) records why a `SearchProvider` is not built. Anything with only a speculative second implementation is not a port; it subscribes to domain events instead.

**Channel** — a named stream of updates a browser subscribes to over the realtime connection, named after the thing it describes: a Variant, an Order, a Cart, a Conversation, or the back office as a whole. Who may subscribe is decided by who owns that thing, not by who asks.

**Presence** — the fact that a participant currently holds an open connection. It expires on its own and is never read back as a fact about the business.
