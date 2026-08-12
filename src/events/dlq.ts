import { DomainEvent } from "./domain.events";
import { logger } from "../utils/logger";
import client from "prom-client";
import { metricsService } from "../metrics/metrics.service";

export interface DeadLetterRecord {
  dlqId: string;
  event: DomainEvent;
  failureReason: string;
  failedAt: string;
  retryCount: number;
}

export class DeadLetterQueueManager {
  private static instance: DeadLetterQueueManager;
  private dlq: Map<string, DeadLetterRecord> = new Map();

  // Event Prometheus Telemetry Metrics
  public eventsPublishedCounter: client.Counter<string>;
  public eventsConsumedCounter: client.Counter<string>;
  public eventsFailedCounter: client.Counter<string>;

  private constructor() {
    this.eventsPublishedCounter = new client.Counter({
      name: "hrms_events_published_total",
      help: "Total number of domain events published",
      labelNames: ["event_name"],
      registers: [metricsService.registry]
    });

    this.eventsConsumedCounter = new client.Counter({
      name: "hrms_events_consumed_total",
      help: "Total number of domain events consumed successfully",
      labelNames: ["event_name"],
      registers: [metricsService.registry]
    });

    this.eventsFailedCounter = new client.Counter({
      name: "hrms_events_failed_total",
      help: "Total number of domain event processing failures",
      labelNames: ["event_name"],
      registers: [metricsService.registry]
    });
  }

  public static getInstance(): DeadLetterQueueManager {
    if (!DeadLetterQueueManager.instance) {
      DeadLetterQueueManager.instance = new DeadLetterQueueManager();
    }
    return DeadLetterQueueManager.instance;
  }

  /**
   * Pushes a poisoned or failed event into the Dead Letter Queue.
   */
  public push(event: DomainEvent, failureReason: string, retryCount = 3): void {
    const record: DeadLetterRecord = {
      dlqId: `dlq_${event.eventId}`,
      event,
      failureReason,
      failedAt: new Date().toISOString(),
      retryCount
    };

    this.dlq.set(record.dlqId, record);
    this.eventsFailedCounter.inc({ event_name: event.eventName });
    logger.error(`☠️ DLQ PUSH: Event [${event.eventName}] (ID: ${event.eventId}) isolated in DLQ. Reason: ${failureReason}`);
  }

  public getDlqRecords(): DeadLetterRecord[] {
    return Array.from(this.dlq.values());
  }

  public remove(dlqId: string): boolean {
    return this.dlq.delete(dlqId);
  }
}

export const dlqManager = DeadLetterQueueManager.getInstance();
