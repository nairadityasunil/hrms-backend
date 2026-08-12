import { describe, it, expect } from "vitest";
import { CreateEmployeeSchema, UpdateEmployeeSchema } from "../../validators/employee.validator";

describe("Unit Test: Employee Joi Schema Validation Certification", () => {
  const validEmployeePayload = {
    empId: "EMP-901",
    name: "John Smith",
    firstName: "John",
    lastName: "Smith",
    email: "john.smith@organization.com",
    dept: "Engineering",
    designation: "Staff Software Engineer"
  };

  it("[VAL-EMP-001] should validate a complete valid employee payload", () => {
    const { error, value } = CreateEmployeeSchema.validate(validEmployeePayload);
    expect(error).toBeUndefined();
    expect(value.empId).toEqual("EMP-901");
    expect(value.empType).toEqual("Full-Time");
    expect(value.status).toEqual("Active");
  });

  it("[VAL-EMP-002] should reject missing required fields", () => {
    const invalidPayload = { name: "Incomplete Payload" };
    const { error } = CreateEmployeeSchema.validate(invalidPayload);
    expect(error).toBeDefined();
    expect(error?.message).toContain('"empId" is required');
  });

  it("[VAL-EMP-003] should reject invalid email addresses", () => {
    const invalidEmailPayload = { ...validEmployeePayload, email: "invalid_email_format" };
    const { error } = CreateEmployeeSchema.validate(invalidEmailPayload);
    expect(error).toBeDefined();
    expect(error?.message).toContain("Invalid email format");
  });

  it("[VAL-EMP-004] should reject unexpected mass-assignment properties (.unknown(false))", () => {
    const maliciousPayload = {
      ...validEmployeePayload,
      isAdmin: true,
      hackedField: "injected_value"
    };

    const { error } = CreateEmployeeSchema.validate(maliciousPayload);
    expect(error).toBeDefined();
    expect(error?.message).toContain('"isAdmin" is not allowed');
  });

  it("[VAL-EMP-005] should reject negative salary values", () => {
    const negativeSalaryPayload = { ...validEmployeePayload, salary: -5000 };
    const { error } = CreateEmployeeSchema.validate(negativeSalaryPayload);
    expect(error).toBeDefined();
    expect(error?.message).toContain('"salary" must be greater than or equal to 0');
  });

  it("should validate partial updates using UpdateEmployeeSchema", () => {
    const updatePayload = { dept: "Product Management", designation: "Director of Product" };
    const { error, value } = UpdateEmployeeSchema.validate(updatePayload);

    expect(error).toBeUndefined();
    expect(value.dept).toEqual("Product Management");
  });
});
