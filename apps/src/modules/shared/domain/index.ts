/**
 * Isomorphic entry. Everything here is pure and safe in a client component;
 * `@/modules/shared` additionally exposes the database and configuration and is
 * therefore server-only.
 */
export type { Clock } from "./clock";
export { asTimestamp, fixedClock, systemClock, toDate } from "./clock";
export type { DomainEvent, EventHandler, EventPublisher, EventRegistry } from "./events";
export { createEventRegistry, domainEvent } from "./events";
export type { IntegrationEvent, IntegrationEventName } from "./integration-events";
export {
  ADMIN_CHANNEL,
  cartChannel,
  channelsFor,
  conversationChannel,
  orderChannel,
  variantChannel
} from "./integration-events";
export type { Locale, LocaleCode } from "./locale";
export { FALLBACK_LOCALE, localePathPrefix, pickTranslation } from "./locale";
export type { CurrencyCode, Money } from "./money";
export {
  add,
  allocate,
  compare,
  formatMoney,
  isNegative,
  isZero,
  max,
  min,
  money,
  multiply,
  negate,
  percentageOf,
  subtract,
  subtractToZero,
  sum,
  zero
} from "./money";
export type { Page, PageRequest } from "./pagination";
export { DEFAULT_PER_PAGE, MAX_PAGE, offsetOf, page, pageRequest } from "./pagination";
export type { AppErrorCode, Result } from "./result";
export { AppError, err, ok, unwrap } from "./result";
export { isValidSlug, slugify, uniqueSlug } from "./slug";
