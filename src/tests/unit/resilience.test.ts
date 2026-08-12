import { describe, it, expect } from "vitest";
import { CircuitBreaker } from "../../resilience/CircuitBreaker";
import { RetryPolicy } from "../../resilience/RetryPolicy";

describe("Unit Test: CircuitBreaker FSM", () => {
  it("should execute action normally when CLOSED", async () => {
    const cb = new CircuitBreaker({ name: "TestCB", failureThreshold: 3, resetTimeoutMs: 1000 });
    const result = await cb.execute(async () => "success", () => "fallback");
    expect(result).toEqual("success");
    expect(cb.getState()).toEqual("CLOSED");
  });

  it("should trip to OPEN state when failure threshold exceeded and execute fallback", async () => {
    const cb = new CircuitBreaker({ name: "TestCB", failureThreshold: 2, resetTimeoutMs: 5000 });

    // Trigger 2 failures
    await cb.execute(async () => { throw new Error("Fail 1"); }, () => "fallback");
    await cb.execute(async () => { throw new Error("Fail 2"); }, () => "fallback");

    expect(cb.getState()).toEqual("OPEN");

    // Subsequent calls should return fallback immediately
    const fallbackRes = await cb.execute(async () => "success", () => "fallback_executed");
    expect(fallbackRes).toEqual("fallback_executed");
  });
});

describe("Unit Test: RetryPolicy with Exponential Backoff", () => {
  it("should retry transient failure and succeed", async () => {
    let attempts = 0;
    const result = await RetryPolicy.execute(
      async () => {
        attempts++;
        if (attempts < 2) throw new Error("Transient network blip");
        return "retry_success";
      },
      { maxRetries: 3, baseDelayMs: 10, jitter: false }
    );

    expect(result).toEqual("retry_success");
    expect(attempts).toEqual(2);
  });
});
