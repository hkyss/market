# 0002. Fixed order for the price pipeline

## Status

Accepted.

## Context

Four independent mechanisms can reduce the same basket: automatic promotions, a loyalty tier discount, a typed promo code, and redeemed loyalty points. Left implicit, their interaction is the single largest source of disputed totals in a store, and a total that cannot be replayed cannot be defended to a customer.

## Decision

One pipeline, one order, always:

1. **Best applicable promotion per line.** Promotions do not stack with each other; the one most favourable to the customer wins.
2. **Loyalty tier discount** on what remains.
3. **Promo code** on what remains after that.
4. **Points redemption**, capped by balance and by a configured share of the goods total.
5. **Shipping**, added last.

Points and promo codes never reduce shipping. Every step appends an `order_adjustment` row, so a stored order replays to its total without consulting today's catalog.

Rejected alternatives:

- **A stackable flag per promotion.** Maximum marketing flexibility, combinatorial explosion in behaviour, and orders that go below margin in ways nobody predicted.
- **One discount per order.** Predictable and margin-safe, but a high-tier customer feels no status during exactly the campaigns that bring them in.

## Consequences

Positive:

- Any total is explainable from rows stored on the order.
- The rule set is small enough to be covered exhaustively by unit tests.

Negative:

- Marketing cannot express "this campaign stacks with that one" without revisiting this decision.
- The order of steps is load-bearing: swapping two changes what customers pay.
