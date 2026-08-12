import { DomainEvent } from "./domain.events";
import { logger } from "../utils/logger";

export interface StoredEventRecord {
  sequenceNumber: number;
  event: DomainEvent;
  storedAt: number;
}

export class EventStore {
  private static instance: EventStore;
  private eventLog: StoredEventRecord[] = [];
  private sequenceCounter = 0;

  private constructor() {}

  public static getInstance(): EventStore {
    if (!EventStore.instance) {
      EventStore.instance = new EventStore();
    }
    return EventStore.instance;
  }

  /**
   * Appends a domain event to the immutable event log.
   */
  public append(event: DomainEvent): StoredEventRecord {
    this.sequenceCounter++;
    const record: StoredEventRecord = {
      sequenceNumber: this.sequenceCounter,
      event: Object.freeze(JSON.parse(JSON.stringify(event))), // Immutable deep copy
      storedAt: Date.now()
    };

    this.eventLog.push(record);
    logger.info(`📦 EventStore Appended [Seq #${record.sequenceNumber}]: ${event.eventName} (ID: ${event.eventId})`);
    return record;
  }

  /**
   * Retrieves all historical events for a specific aggregate ID.
   */
  public getEventsByAggregateId(aggregateId: string): DomainEvent[] {
    return this.eventLog
      .filter(record => record.event.aggregateId === aggregateId)
      .map(record => record.event);
  }

  /**
   * Retrieves all events of a specific event name.
   */
  public getEventsByName(eventName: string): DomainEvent[] {
    return this.eventLog
      .filter(record => record.event.eventName === eventName)
      .map(record => record.event);
  }

  /**
   * Retrieves all events within a sequence range.
   */
  public getEventsBySequenceRange(fromSeq: number, toSeq?: number): DomainEvent[] {
    return this.eventLog
      .filter(record => record.sequenceNumber >= fromSeq && (!toSeq || record.sequenceNumber <= toSeq))
      .map(record => record.event);
  }

  public getTotalEventsCount(): number {
    return this.eventLog.length;
  }
}

export const eventStore = EventStore.getInstance();
