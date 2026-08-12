import { logger } from "../utils/logger";

export class InboxService {
  private static instance: InboxService;
  private processedEvents: Map<string, number> = new Map();
  private retentionMs = 24 * 60 * 60 * 1000; // 24 Hours

  private constructor() {
    setInterval(() => this.cleanupExpired(), 60 * 60 * 1000);
  }

  public static getInstance(): InboxService {
    if (!InboxService.instance) {
      InboxService.instance = new InboxService();
    }
    return InboxService.instance;
  }

  /**
   * Checks if an event has already been processed by this consumer instance.
   */
  public isProcessed(eventId: string): boolean {
    return this.processedEvents.has(eventId);
  }

  /**
   * Marks an event as processed to prevent duplicate processing.
   */
  public markProcessed(eventId: string): void {
    this.processedEvents.set(eventId, Date.now());
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [eventId, timestamp] of this.processedEvents.entries()) {
      if (now - timestamp > this.retentionMs) {
        this.processedEvents.delete(eventId);
      }
    }
  }
}

export const inboxService = InboxService.getInstance();
