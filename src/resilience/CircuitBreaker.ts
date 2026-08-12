import { logger } from "../utils/logger";

export enum CircuitState {
  CLOSED = "CLOSED",
  OPEN = "OPEN",
  HALF_OPEN = "HALF_OPEN"
}

export interface CircuitBreakerOptions {
  failureThreshold?: number; // Number of consecutive failures to open circuit
  resetTimeoutMs?: number;   // Time to wait before entering HALF_OPEN state
  name?: string;
}

export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failureCount = 0;
  private lastFailureTime = 0;

  private readonly failureThreshold: number;
  private readonly resetTimeoutMs: number;
  private readonly name: string;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold || 5;
    this.resetTimeoutMs = options.resetTimeoutMs || 10000;
    this.name = options.name || "DefaultCircuitBreaker";
  }

  public getState(): CircuitState {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() - this.lastFailureTime > this.resetTimeoutMs) {
        this.state = CircuitState.HALF_OPEN;
        logger.info(`⚡ CircuitBreaker [${this.name}] entering HALF_OPEN state. Testing connection...`);
      }
    }
    return this.state;
  }

  /**
   * Executes a command protected by the Circuit Breaker FSM.
   * If OPEN, immediately returns fallback response without executing command.
   */
  public async execute<T>(action: () => Promise<T>, fallback: () => T | Promise<T>): Promise<T> {
    const currentState = this.getState();

    if (currentState === CircuitState.OPEN) {
      logger.warn(`⚠️ CircuitBreaker [${this.name}] is OPEN. Bypassing call and returning fallback response.`);
      return await fallback();
    }

    try {
      const result = await action();
      this.onSuccess();
      return result;
    } catch (error: any) {
      this.onFailure(error);
      logger.error(`❌ CircuitBreaker [${this.name}] caught execution failure: ${error.message}`);
      return await fallback();
    }
  }

  private onSuccess(): void {
    if (this.state === CircuitState.HALF_OPEN) {
      logger.info(`✅ CircuitBreaker [${this.name}] successfully recovered! Switching to CLOSED state.`);
    }
    this.failureCount = 0;
    this.state = CircuitState.CLOSED;
  }

  private onFailure(error: any): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.failureThreshold || this.state === CircuitState.HALF_OPEN) {
      this.state = CircuitState.OPEN;
      logger.error(`🚨 CircuitBreaker [${this.name}] TRIP OPEN! Consecutively failed ${this.failureCount} times. Isolated for ${this.resetTimeoutMs}ms.`);
    }
  }
}
