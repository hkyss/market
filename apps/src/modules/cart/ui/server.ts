/**
 * Server-rendered UI. Kept out of `./index` because a client component that
 * imports the barrel would otherwise drag `next/headers` into the browser graph.
 */
export { CartCountLink, CartLinkFallback, type CartLinkProps } from "./cart-count-link";
