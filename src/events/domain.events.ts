import { v4 as uuidv4 } from "uuid";

export interface EventActor {
  empId?: number;
  email?: string;
  ipAddress?: string;
}

export interface DomainEvent<T = any> {
  eventId: string;
  eventName: string;
  aggregateId: string;
  aggregateType: string;
  tenantId: string;
  timestamp: string;
  version: string;
  correlationId: string;
  requestId: string;
  actor: EventActor;
  payload: T;
  metadata: Record<string, any>;
}

export enum DomainEventType {
  // Employee Domain Events
  EMPLOYEE_CREATED = "EMPLOYEE_CREATED",
  EMPLOYEE_UPDATED = "EMPLOYEE_UPDATED",
  EMPLOYEE_DELETED = "EMPLOYEE_DELETED",
  EMPLOYEE_ONBOARDING_STARTED = "EMPLOYEE_ONBOARDING_STARTED",
  EMPLOYEE_ONBOARDING_COMPLETED = "EMPLOYEE_ONBOARDING_COMPLETED",

  // Attendance Events
  ATTENDANCE_CHECKED_IN = "ATTENDANCE_CHECKED_IN",
  ATTENDANCE_CHECKED_OUT = "ATTENDANCE_CHECKED_OUT",

  // Leave Events
  LEAVE_APPLIED = "LEAVE_APPLIED",
  LEAVE_APPROVED = "LEAVE_APPROVED",
  LEAVE_REJECTED = "LEAVE_REJECTED",

  // Expense Events
  EXPENSE_SUBMITTED = "EXPENSE_SUBMITTED",
  EXPENSE_APPROVED = "EXPENSE_APPROVED",

  // ATS Recruitment Events
  CANDIDATE_APPLIED = "CANDIDATE_APPLIED",
  CANDIDATE_HIRED = "CANDIDATE_HIRED",

  // Inventory & Asset Events
  ASSET_ASSIGNED = "ASSET_ASSIGNED",
  ASSET_RETURNED = "ASSET_RETURNED",

  // Security & Authentication Events
  USER_LOGIN_SUCCESS = "USER_LOGIN_SUCCESS",
  USER_LOGIN_FAILED = "USER_LOGIN_FAILED",
  PASSWORD_CHANGED = "PASSWORD_CHANGED"
}

export class DomainEventFactory {
  public static create<T>(
    eventName: string,
    aggregateId: string,
    aggregateType: string,
    payload: T,
    options: {
      tenantId?: string;
      actor?: EventActor;
      requestId?: string;
      correlationId?: string;
      metadata?: Record<string, any>;
    } = {}
  ): DomainEvent<T> {
    return {
      eventId: `evt_${uuidv4().replace(/-/g, "").substring(0, 16)}`,
      eventName,
      aggregateId,
      aggregateType,
      tenantId: options.tenantId || "default_tenant",
      timestamp: new Date().toISOString(),
      version: "1.0",
      correlationId: options.correlationId || `corr_${uuidv4().substring(0, 8)}`,
      requestId: options.requestId || `req_unknown`,
      actor: options.actor || {},
      payload,
      metadata: options.metadata || {}
    };
  }
}
