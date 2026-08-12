import { eventStore } from "./eventStore";
import { eventBus } from "./eventBus";
import { logger } from "../utils/logger";

export interface ReplayOptions {
  aggregateId?: string;
  eventName?: string;
  fromSequence?: number;
  toSequence?: number;
}

export class EventReplayEngine {
  private static instance: EventReplayEngine;

  private constructor() {}

  public static getInstance(): EventReplayEngine {
    if (!EventReplayEngine.instance) {
      EventReplayEngine.instance = new EventReplayEngine();
    }
    return EventReplayEngine.instance;
  }

  /**
   * Replays matching historical events from the EventStore through the EventBus.
   */
  public async replay(options: ReplayOptions = {}): Promise<{ replayedCount: number }> {
    logger.warn(`🔄 Starting Event Replay... Filters: ${JSON.stringify(options)}`);

    let eventsToReplay = eventStore.getEventsBySequenceRange(options.fromSequence || 1, options.toSequence);

    if (options.aggregateId) {
      eventsToReplay = eventsToReplay.filter(evt => evt.aggregateId === options.aggregateId);
    }

    if (options.eventName) {
      eventsToReplay = eventsToReplay.filter(evt => evt.eventName === options.eventName);
    }

    let count = 0;
    for (const event of eventsToReplay) {
      const replayEvent = {
        ...event,
        metadata: { ...event.metadata, isReplay: true, replayedAt: new Date().toISOString() }
      };

      await eventBus.publish(replayEvent);
      count++;
    }

    logger.info(`✅ Event Replay Completed. Successfully replayed ${count} domain events.`);
    return { replayedCount: count };
  }
}

export const eventReplayEngine = EventReplayEngine.getInstance();
