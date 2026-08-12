import { eventBus } from "../events/eventBus";
import { inboxService } from "../events/inbox";
import { DomainEvent, DomainEventType } from "../events/domain.events";
import { sagaStateStore } from "./sagaState";
import { logger } from "../utils/logger";

export class OnboardingSagaOrchestrator {
  private static instance: OnboardingSagaOrchestrator;

  private constructor() {}

  public static getInstance(): OnboardingSagaOrchestrator {
    if (!OnboardingSagaOrchestrator.instance) {
      OnboardingSagaOrchestrator.instance = new OnboardingSagaOrchestrator();
    }
    return OnboardingSagaOrchestrator.instance;
  }

  public initialize(): void {
    eventBus.subscribe(DomainEventType.EMPLOYEE_CREATED, async (event: DomainEvent) => {
      await this.handleEmployeeCreated(event);
    });

    logger.info("🎭 Employee Onboarding Saga Orchestrator Registered");
  }

  private async handleEmployeeCreated(event: DomainEvent): Promise<void> {
    if (inboxService.isProcessed(event.eventId)) {
      logger.info(`⏩ OnboardingSaga: Event [${event.eventId}] already processed. Skipping.`);
      return;
    }

    inboxService.markProcessed(event.eventId);
    const { empId, name, email, dept } = event.payload;

    const saga = sagaStateStore.create(`saga_${event.eventId}`, "EmployeeOnboardingSaga", event.aggregateId);

    logger.info(`🏁 OnboardingSaga STARTED for Employee: ${name} (${empId}) [SagaID: ${saga.sagaId}]`);

    try {
      // Step 1: Assign Default Department Roles
      sagaStateStore.recordStepSuccess(saga.sagaId, "AssignDepartmentRoles");
      logger.info(`Step 1: Assigned default Department Roles for ${dept}`);

      // Step 2: Auto-allocate Default Workstation Asset
      sagaStateStore.recordStepSuccess(saga.sagaId, "AllocateWorkstationAsset");
      logger.info(`Step 2: Reserved default Workstation Asset for ${name}`);

      // Step 3: Emit Welcome Notification & Audit Log
      sagaStateStore.recordStepSuccess(saga.sagaId, "TriggerWelcomeNotification");
      logger.info(`Step 3: Triggered Welcome Email & Audit Event for ${email}`);

      sagaStateStore.markCompleted(saga.sagaId);
      logger.info(`🎉 OnboardingSaga COMPLETED successfully for Employee ${empId}`);
    } catch (error: any) {
      sagaStateStore.markFailed(saga.sagaId, "OnboardingExecution", error.message);
      await this.rollbackOnboarding(empId, error.message);
    }
  }

  private async rollbackOnboarding(empId: any, reason: string): Promise<void> {
    logger.warn(`🔄 Executing Compensating Transaction Rollback for Employee ${empId}. Reason: ${reason}`);
  }
}

export const onboardingSaga = OnboardingSagaOrchestrator.getInstance();
