import { logger } from "../utils/logger";

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  jitter?: boolean;
  name?: string;
}

export class RetryPolicy {
  /**
   * Executes an async operation with exponential backoff and randomized full jitter.
   */
  public static async execute<T>(
    action: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const maxRetries = options.maxRetries || 3;
    const baseDelayMs = options.baseDelayMs || 100;
    const maxDelayMs = options.maxDelayMs || 2000;
    const jitter = options.jitter !== undefined ? options.jitter : true;
    const name = options.name || "RetryOperation";

    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        return await action();
      } catch (error: any) {
        attempt++;

        // Do not retry client validation (4xx) or authorization failures
        if (error.status && error.status >= 400 && error.status < 500) {
          throw error;
        }

        if (attempt > maxRetries) {
          logger.error(`❌ [${name}] Exceeded maximum retry attempts (${maxRetries}). Throwing failure.`);
          throw error;
        }

        // Exponential backoff formula with jitter
        const exponentialDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt));
        const finalDelay = jitter ? Math.floor(exponentialDelay / 2 + Math.random() * (exponentialDelay / 2)) : exponentialDelay;

        logger.warn(`⚠️ [${name}] Attempt ${attempt} failed: ${error.message}. Retrying in ${finalDelay}ms...`);
        await new Promise(resolve => setTimeout(resolve, finalDelay));
      }
    }

    throw new Error(`RetryPolicy [${name}] unexpected execution termination.`);
  }
}
