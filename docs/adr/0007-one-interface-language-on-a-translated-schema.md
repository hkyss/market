# 0007. One interface language on a fully translated schema

## Status

Accepted.

## Context

The schema is multilingual throughout: twelve `*_translation` tables, locale
registered in the database, `UNIQUE(locale, slug)` on every translated slug. The
application was not. `const LOCALE = "en"` appeared in fifty-five files, there was
one dictionary in `src/i18n/dictionaries`, and no way for a reader to choose a
language.

So the repository claimed a capability it did not have, and the hardcoded constant
made the claim expensive to honour later.

Delivering it properly means locale-segmented routes, a switcher, a second
dictionary translated in full, translated seed content, `hreflang`, and a sitemap per
language. That is a large piece of work whose visible result is a second language
nobody asked for yet.

Delivering it improperly — language in a cookie, one URL serving two languages —
would contradict the SEO work already done in this codebase: canonical URLs,
`noindex` on filtered views, sitemap, JSON-LD.

## Decision

Ship one interface language, and stop pretending otherwise.

The locale is resolved once per request and passed down, instead of being written
literally in every file that needs it. The registry, the translation tables and the
per-locale queries stay exactly as they are.

Adding a second language is then a routing change plus a dictionary, not a rewrite of
the application.

## Consequences

Positive:

- The schema keeps its shape, so no migration is needed when a second language
  arrives.
- One place decides the locale, so the decision is visible instead of scattered.

Negative:

- The translation tables carry a single row per record for now, which reads as
  overhead to anyone who has not read this file.
- Until routes are segmented, there is nowhere for a language switcher to go.
