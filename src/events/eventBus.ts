import { DomainEvent } from "./domain.events";
import { eventStore } from "./eventStore";
import { schemaRegistry } from "./schemaRegistry";
import { dlqManager } from "./dlq";
import { logger } from "../utils/logger";

export type EventHandler<T = any> = (event: DomainEvent<T>) => Promise<void>;

export class EventBus {
  private static instance: EventBus;
  private handlers: Map<string, EventHandler[]> = new Map();

  private constructor() {}

  public static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  /**
   * Subscribes an async handler to a domain event name.
   */
  public subscribe<T = any>(eventName: string, handler: EventHandler<T>): void {
    if (!this.handlers.has(eventName)) {
      this.handlers.set(eventName, []);
    }
    this.handlers.get(eventName)!.push(handler);
    logger.info(`📡 Subscribed event handler for [${eventName}]`);
  }

  /**
   * Publishes a domain event to all registered subscribers.
   */
  public async publish<T = any>(event: DomainEvent<T>): Promise<void> {
    // 1. Schema Validation Check
    const schemaValidation = schemaRegistry.validate(event);
    if (!schemaValidation.isValid) {
      logger.error(`❌ EventBus Rejected [${event.eventName}]: Schema validation error: ${schemaValidation.error}`);
      dlqManager.push(event, `Schema Validation Error: ${schemaValidation.error}`);
      return;
    }

    // 2. Append to Immutable EventStore
    if (!event.metadata?.isReplay) {
      eventStore.append(event);
    }

    dlqManager.eventsPublishedCounter.inc({ event_name: event.eventName });

    logger.info(`📢 EventBus Publishing [${event.eventName}] (ID: ${event.eventId})`, {
      aggregateId: event.aggregateId,
      requestId: event.requestId
    });

    const registeredHandlers = this.handlers.get(event.eventName) || [];

    for (const handler of registeredHandlers) {
      try {
        await handler(event);
        dlqManager.eventsConsumedCounter.inc({ event_name: event.eventName });
      } catch (error: any) {
        logger.error(`❌ EventBus Error processing handler for [${event.eventName}]: ${error.message}`, {
          eventId: event.eventId,
          stack: error.stack
        });
        dlqManager.push(event, error.message);
      }
    }
  }
}

export const eventBus = EventBus.getInstance();
