import { DomainEvent } from "./domain.events";
import { eventBus } from "./eventBus";
import { logger } from "../utils/logger";

export interface OutboxRecord {
  id: string;
  event: DomainEvent;
  status: "PENDING" | "PROCESSED" | "FAILED";
  retryCount: number;
  createdAt: number;
}

export class OutboxService {
  private static instance: OutboxService;
  private pendingOutbox: Map<string, OutboxRecord> = new Map();

  private constructor() {
    // Background worker loop to flush pending outbox events every 2 seconds
    setInterval(() => this.flushOutbox(), 2000);
  }

  public static getInstance(): OutboxService {
    if (!OutboxService.instance) {
      OutboxService.instance = new OutboxService();
    }
    return OutboxService.instance;
  }

  /**
   * Persists an event into the Transactional Outbox before publishing.
   */
  public async enqueue(event: DomainEvent): Promise<void> {
    this.pendingOutbox.set(event.eventId, {
      id: event.eventId,
      event,
      status: "PENDING",
      retryCount: 0,
      createdAt: Date.now()
    });

    setImmediate(() => this.flushOutbox());
  }

  private async flushOutbox(): Promise<void> {
    for (const [id, record] of this.pendingOutbox.entries()) {
      if (record.status === "PROCESSED") continue;

      try {
        await eventBus.publish(record.event);
        record.status = "PROCESSED";
        this.pendingOutbox.delete(id);
      } catch (error: any) {
        record.retryCount++;
        if (record.retryCount > 3) {
          record.status = "FAILED";
          logger.error(`❌ Outbox event [${id}] failed after 3 retries. Moved to DLQ.`);
        }
      }
    }
  }
}

export const outboxService = OutboxService.getInstance();
