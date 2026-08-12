import { describe, it, expect } from "vitest";
import { eventBus } from "../../events/eventBus";
import { eventStore } from "../../events/eventStore";
import { outboxService } from "../../events/outbox";
import { inboxService } from "../../events/inbox";
import { DomainEventFactory, DomainEventType } from "../../events/domain.events";
import { sagaStateStore } from "../../sagas/sagaState";

describe("Integration Test: Event-Driven Platform & Saga Flow", () => {
  it("should append event to EventStore and publish via EventBus", async () => {
    let handlerCalled = false;

    eventBus.subscribe("TEST_EVENT_V1", async (event) => {
      handlerCalled = true;
      expect(event.aggregateId).toEqual("agg_991");
    });

    const event = DomainEventFactory.create("TEST_EVENT_V1", "agg_991", "TestModel", { foo: "bar" });
    await eventBus.publish(event);

    expect(handlerCalled).toBe(true);
    expect(eventStore.getTotalEventsCount()).toBeGreaterThan(0);
  });

  it("should process Outbox events and deduplicate in Inbox", async () => {
    const event = DomainEventFactory.create("DUMMY_EVENT", "agg_100", "TestModel", { data: "test" });
    await outboxService.enqueue(event);

    expect(inboxService.isProcessed(event.eventId)).toBe(false);
    inboxService.markProcessed(event.eventId);
    expect(inboxService.isProcessed(event.eventId)).toBe(true);
  });

  it("should track saga lifecycle state transitions", () => {
    const saga = sagaStateStore.create("saga_test_10", "TestSaga", "emp_500");
    expect(saga.status).toEqual("IN_PROGRESS");

    sagaStateStore.recordStepSuccess("saga_test_10", "Step1_Roles");
    sagaStateStore.markCompleted("saga_test_10");

    const updated = sagaStateStore.getSaga("saga_test_10");
    expect(updated?.status).toEqual("COMPLETED");
    expect(updated?.completedSteps).toContain("Step1_Roles");
  });
});
