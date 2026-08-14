# 0006. Realtime through a separate gateway, and never as the source of truth

## Status

Accepted.

## Context

Four surfaces need to change without a page reload: stock on the product page and in
the cart, order state in the customer's account, operator notifications in the back
office, and a support conversation that is bidirectional by nature.

Next.js route handlers can stream a response, so server-sent events need no new
service. They cannot accept a connection upgrade, so a WebSocket needs either a
custom server wrapped around Next or a process beside it. A support chat with
presence and typing indicators is the case that decides it: the client has to push
as well as receive, and presence has to be held somewhere that survives a single
request.

Whatever carries the messages, something has to produce them. `EventPublisher` and
`EventRegistry` existed as interfaces with no implementation, and the `queue-node`
service pointed at a worker file that was never written — so the chain from a domain
change to a browser had no middle.

## Decision

Two processes beside Next, both built from the same image and the same source tree:

- `queue-node` drains an `outbox` table written inside the same transaction as the
  change it describes, and publishes each row to Redis.
- `realtime` holds the WebSocket connections, subscribes to Redis, and fans out.

They are separate because they scale differently. The gateway grows with concurrent
browsers; the worker must not, because two workers draining one outbox deliver
everything twice.

Connections arrive through the existing nginx gateway, which already maps
`$http_upgrade`. The cookie rides the upgrade request, so the gateway authenticates
by reading the Better Auth session straight from Postgres, and identifies a guest by
the same anonymous cart token the storefront already sets. No second secret, no
ticket exchange.

Subscription is allow-listed per channel rather than open: `order:{id}` to its owner
or staff, `admin` to staff, `cart:{token}` to whoever presents the token,
`conversation:{id}` to a participant or staff.

**The socket is an accelerator, not a source of truth.** Delivery is at-most-once.
A dropped connection reconnects with exponential backoff, after which the storefront
refetches state and the chat asks for messages after the last id it holds. Every page
renders correctly and every action completes with the socket switched off.

## Consequences

Positive:

- Server rendering and caching stay intact, because no page depends on a live
  connection for correctness.
- Redis stops being a service that runs without being used.
- The outbox makes email, web push and the socket the same mechanism with different
  subscribers, instead of three places that each remember to fire.

Negative:

- Two more processes to run, and a gateway that must be reachable from the browser
  but is not Next.
- `.docker/compose.yml` and `nginx/entrypoint.sh` are skeleton-owned, so both now
  carry project edits that will surface as merge conflicts on `skeleton.update`.
- Session validation is duplicated: Better Auth owns it inside Next, and the gateway
  reads the same tables independently.
- At-most-once means a client that reconnects has to refetch. Anything that needs a
  guaranteed sequence must not be built on this channel.
