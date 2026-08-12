import { logger } from "../utils/logger";

export type SagaStatus = "IN_PROGRESS" | "COMPLETED" | "COMPENSATING" | "FAILED";

export interface SagaInstance {
  sagaId: string;
  sagaName: string;
  aggregateId: string;
  status: SagaStatus;
  currentStep: number;
  completedSteps: string[];
  failedStep?: string;
  errorReason?: string;
  startedAt: string;
  updatedAt: string;
}

export class SagaStateStore {
  private static instance: SagaStateStore;
  private sagas: Map<string, SagaInstance> = new Map();

  private constructor() {}

  public static getInstance(): SagaStateStore {
    if (!SagaStateStore.instance) {
      SagaStateStore.instance = new SagaStateStore();
    }
    return SagaStateStore.instance;
  }

  public create(sagaId: string, sagaName: string, aggregateId: string): SagaInstance {
    const instance: SagaInstance = {
      sagaId,
      sagaName,
      aggregateId,
      status: "IN_PROGRESS",
      currentStep: 0,
      completedSteps: [],
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.sagas.set(sagaId, instance);
    logger.info(`🎭 PersistentSaga Created [${sagaName}]: SagaID=${sagaId}, AggregateID=${aggregateId}`);
    return instance;
  }

  public recordStepSuccess(sagaId: string, stepName: string): void {
    const instance = this.sagas.get(sagaId);
    if (!instance) return;

    instance.currentStep++;
    instance.completedSteps.push(stepName);
    instance.updatedAt = new Date().toISOString();
  }

  public markCompleted(sagaId: string): void {
    const instance = this.sagas.get(sagaId);
    if (!instance) return;

    instance.status = "COMPLETED";
    instance.updatedAt = new Date().toISOString();
    logger.info(`🎉 PersistentSaga COMPLETED: ${sagaId}`);
  }

  public markFailed(sagaId: string, stepName: string, reason: string): void {
    const instance = this.sagas.get(sagaId);
    if (!instance) return;

    instance.status = "FAILED";
    instance.failedStep = stepName;
    instance.errorReason = reason;
    instance.updatedAt = new Date().toISOString();
    logger.error(`🚨 PersistentSaga FAILED: ${sagaId} at step [${stepName}]. Reason: ${reason}`);
  }

  public getSaga(sagaId: string): SagaInstance | undefined {
    return this.sagas.get(sagaId);
  }

  public getRunningSagas(): SagaInstance[] {
    return Array.from(this.sagas.values()).filter(s => s.status === "IN_PROGRESS");
  }
}

export const sagaStateStore = SagaStateStore.getInstance();
