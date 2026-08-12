/**
 * Employee Validator Extended Edge-Case Test Suite
 * Phase 5: Validation Certification
 *
 * Extends existing employee.validator.test.ts with:
 *   - Whitespace-only field rejection
 *   - Status enum boundary testing (all valid / one invalid)
 *   - Nested bank object partial fields
 *   - Custom leaveBalance values
 *   - SQL injection strings in email
 *   - EmployeeQuerySchema unknown property rejection
 *
 * Strategy: Pure Joi schema validation — zero external dependencies.
 */
import { describe, it, expect } from "vitest";
import { CreateEmployeeSchema, UpdateEmployeeSchema, EmployeeQuerySchema } from "../../validators/employee.validator";

// ─── Shared valid base payload ────────────────────────────────────────────────
const BASE = {
  empId: "EMP-500",
  name: "Test User",
  firstName: "Test",
  lastName: "User",
  email: "test.user@org.com",
  dept: "Engineering",
  designation: "Engineer"
};

describe("Employee Validator Extended — Edge Cases & Boundary Conditions", () => {

  // ── VAL-EMP-006: Status enum ───────────────────────────────────────────────
  it("[VAL-EMP-006] accepts all valid status enum values", () => {
    const validStatuses = ["Active", "Probation", "Confirmed", "On Notice", "Draft", "Archived"];

    for (const status of validStatuses) {
      const { error } = CreateEmployeeSchema.validate({ ...BASE, status });
      expect(error, `Status "${status}" should be valid`).toBeUndefined();
    }
  });

  it("[VAL-EMP-007] rejects invalid status value", () => {
    const { error } = CreateEmployeeSchema.validate({ ...BASE, status: "HACKED_STATUS" });
    expect(error).toBeDefined();
    expect(error?.message).toContain('"status" must be one of');
  });

  // ── VAL-EMP-008: Whitespace-only trim() ───────────────────────────────────
  it("[VAL-EMP-008] trims whitespace from string fields", () => {
    const { error, value } = CreateEmployeeSchema.validate({ ...BASE, dept: "  Engineering  " });
    expect(error).toBeUndefined();
    expect(value.dept).toBe("Engineering");
  });

  // ── VAL-EMP-009: Nested bank object ───────────────────────────────────────
  it("[VAL-EMP-009] accepts nested bank object with partial fields", () => {
    const { error } = CreateEmployeeSchema.validate({
      ...BASE,
      bank: { bankName: "ICICI Bank" }
    });
    expect(error).toBeUndefined();
  });

  it("[VAL-EMP-009b] bank object is optional — payload without bank passes", () => {
    const { error } = CreateEmployeeSchema.validate({ ...BASE });
    expect(error).toBeUndefined();
  });

  // ── VAL-EMP-010: Custom leaveBalance ─────────────────────────────────────
  it("[VAL-EMP-010] accepts custom leaveBalance values", () => {
    const { error, value } = CreateEmployeeSchema.validate({
      ...BASE,
      leaveBalance: { CL: 10, PL: 15, SL: 6, EL: 10, UPL: 2 }
    });
    expect(error).toBeUndefined();
    expect(value.leaveBalance.CL).toBe(10);
    expect(value.leaveBalance.PL).toBe(15);
  });

  // ── VAL-EMP-011: SQL injection in email ───────────────────────────────────
  it("[VAL-EMP-011] rejects SQL injection string as email (no @ sign — clearly malformed)", () => {
    // A genuinely malformed injection: no @ symbol, contains SQL payload characters
    const sqlPayload = { ...BASE, email: "' OR '1'='1'; DROP TABLE employees;--" };
    const { error } = CreateEmployeeSchema.validate(sqlPayload);
    // Joi .email() rejects strings without proper domain@host structure
    expect(error).toBeDefined();
    expect(error?.message).toContain("Invalid email format");
  });

  it("[VAL-EMP-011b] rejects classic UNION-based SQL injection as email", () => {
    const { error } = CreateEmployeeSchema.validate({
      ...BASE,
      email: "'; DROP TABLE employees; --"
    });
    expect(error).toBeDefined();
  });

  // ── VAL-EMP-012: EmployeeQuerySchema ─────────────────────────────────────
  it("[VAL-EMP-012] EmployeeQuerySchema accepts all known filter fields", () => {
    const { error } = EmployeeQuerySchema.validate({
      dept: "Engineering",
      status: "Active",
      location: "Ahmedabad",
      search: "Alice",
      shift: "9 AM"
    });
    expect(error).toBeUndefined();
  });

  it("[VAL-EMP-012b] EmployeeQuerySchema rejects unknown query parameters", () => {
    const { error } = EmployeeQuerySchema.validate({
      dept: "Engineering",
      maliciousQuery: "injected"
    });
    expect(error).toBeDefined();
    expect(error?.message).toContain('"maliciousQuery" is not allowed');
  });

  it("[VAL-EMP-012c] EmployeeQuerySchema accepts empty query (all optional)", () => {
    const { error } = EmployeeQuerySchema.validate({});
    expect(error).toBeUndefined();
  });

  // ── UpdateEmployeeSchema edge cases ──────────────────────────────────────
  it("UpdateEmployeeSchema: all fields optional — empty object passes", () => {
    const { error } = UpdateEmployeeSchema.validate({});
    expect(error).toBeUndefined();
  });

  it("UpdateEmployeeSchema: rejects mass-assignment unknown properties", () => {
    const { error } = UpdateEmployeeSchema.validate({
      dept: "HR",
      passwordHash: "injected_hash_attempt",
      isAdmin: true
    });
    expect(error).toBeDefined();
    expect(error?.message).toContain("is not allowed");
  });

  it("UpdateEmployeeSchema: rejects negative salary on update", () => {
    const { error } = UpdateEmployeeSchema.validate({ salary: -1 });
    expect(error).toBeDefined();
    expect(error?.message).toContain('"salary" must be greater than or equal to 0');
  });
});
