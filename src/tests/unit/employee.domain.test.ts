import { describe, it, expect, vi } from "vitest";
import { EmployeeSerializer } from "../../serializers/employee.serializer";
import { EmployeeService } from "../../services/EmployeeService";

describe("Unit Test: EmployeeSerializer Security Field Stripping", () => {
  it("should strip sensitive security fields from employee payload", () => {
    const rawEmployee = {
      id: 14,
      empId: "ESB-1001",
      name: "Yash Raval",
      email: "yash.raval@espark.com",
      dept: "Engineering",
      passwordHash: "$2a$12$eXampLeHaShValue99182312!",
      tokenVersion: 2,
      failedLoginAttempts: 3,
      lockedUntil: new Date("2026-10-01"),
      refreshTokenHash: "hashed_refresh_token_value"
    };

    const serialized = EmployeeSerializer.serialize(rawEmployee);

    expect(serialized.id).toEqual(14);
    expect(serialized.name).toEqual("Yash Raval");
    expect(serialized.email).toEqual("yash.raval@espark.com");

    // Security assertions: sensitive fields MUST be undefined
    expect(serialized.passwordHash).toBeUndefined();
    expect(serialized.tokenVersion).toBeUndefined();
    expect(serialized.failedLoginAttempts).toBeUndefined();
    expect(serialized.lockedUntil).toBeUndefined();
    expect(serialized.refreshTokenHash).toBeUndefined();
  });

  it("should serialize array of employee objects cleanly", () => {
    const rawList = [
      { id: 1, name: "Alice", passwordHash: "secret_1" },
      { id: 2, name: "Bob", passwordHash: "secret_2" }
    ];

    const serializedList = EmployeeSerializer.serializeMany(rawList);

    expect(serializedList).toHaveLength(2);
    expect(serializedList[0].name).toEqual("Alice");
    expect(serializedList[0].passwordHash).toBeUndefined();
    expect(serializedList[1].name).toEqual("Bob");
    expect(serializedList[1].passwordHash).toBeUndefined();
  });

  it("should handle null or invalid input gracefully", () => {
    expect(EmployeeSerializer.serialize(null)).toBeNull();
    expect(EmployeeSerializer.serializeMany(null as any)).toEqual([]);
  });
});

describe("Unit Test: EmployeeService Business Logic & Defaults", () => {
  it("should fill missing defaults when creating employee payload", async () => {
    const mockEmpRepo: any = {
      create: vi.fn(async (payload) => ({ id: 99, ...payload }))
    };

    const mockDeptRepo: any = {
      findById: vi.fn(async () => ({ id: 1, name: "Human Resources", shortName: "HR", parentDepartmentId: null, status: "Active" })),
      findMainDepartments: vi.fn(async () => [{ id: 1, name: "Human Resources", shortName: "HR", parentDepartmentId: null, status: "Active" }]),
      create: vi.fn(async (d) => ({ id: 1, ...d }))
    };

    const service = new EmployeeService(mockEmpRepo, mockDeptRepo);
    const input = {
      firstName: "Jane",
      lastName: "Doe",
      email: "jane.doe@organization.com"
    };

    const created = await service.createEmployee(input);

    expect(created.name).toEqual("Jane Doe");
    expect(created.empId).toMatch(/^\d{2}[A-Z0-9]{2,10}\d{3,}/);
    expect(created.status).toEqual("Active");
    expect(created.leaveBalance).toEqual({ CL: 7, PL: 12, SL: 5, EL: 8, UPL: 0 });
    expect(mockEmpRepo.create).toHaveBeenCalled();
  });

  it("should throw error when updating or deleting non-existent employee", async () => {
    const mockEmpRepo: any = {
      findById: vi.fn(async () => null),
      findByEmpId: vi.fn(async () => null)
    };
    const mockDeptRepo: any = {};

    const service = new EmployeeService(mockEmpRepo, mockDeptRepo);

    await expect(service.updateEmployee("INVALID-ID", { name: "New Name" })).rejects.toThrow("Employee record not found");
    await expect(service.deleteEmployee(9999)).rejects.toThrow("Employee record not found");
  });
});
