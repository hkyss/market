/**
 * Integrations subscribe to these instead of being called from domain services,
 * so adding one never edits the code that produced the event.
 */
export interface DomainEvent<TName extends string = string, TPayload = unknown> {
  readonly name: TName;
  readonly payload: TPayload;
  readonly occurredAt: Date;
}

export type EventHandler<TEvent extends DomainEvent = DomainEvent> = (
  event: TEvent
) => Promise<void>;

export interface EventPublisher {
  publish(events: readonly DomainEvent[]): Promise<void>;
}

export interface EventRegistry {
  on(name: string, handler: EventHandler): void;
  handlersFor(name: string): readonly EventHandler[];
}

export function createEventRegistry(): EventRegistry {
  const handlers = new Map<string, EventHandler[]>();
  return {
    on(name, handler) {
      const existing = handlers.get(name) ?? [];
      existing.push(handler);
      handlers.set(name, existing);
    },
    handlersFor(name) {
      return handlers.get(name) ?? [];
    }
  };
}

export function domainEvent<TName extends string, TPayload>(
  name: TName,
  payload: TPayload,
  occurredAt: Date
): DomainEvent<TName, TPayload> {
  return { name, payload, occurredAt };
}
