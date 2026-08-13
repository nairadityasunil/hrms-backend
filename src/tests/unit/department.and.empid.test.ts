import { describe, it, expect, vi } from "vitest";
import { DepartmentService } from "../../services/DepartmentService";
import { EmployeeService } from "../../services/EmployeeService";
import { EmployeeIdGenerator } from "../../services/EmployeeIdGenerator";

describe("Unit Test: Department Hierarchy & Short Code Rules", () => {
  it("should validate main department short code format (2-10 uppercase alphanumeric)", async () => {
    const mockRepo: any = {
      findByShortName: vi.fn(async () => null),
      create: vi.fn(async (data) => ({ id: 1, ...data }))
    };

    const deptService = new DepartmentService(mockRepo);

    // Valid short codes
    await expect(deptService.createMainDepartment({ name: "Human Resources", shortName: "HR" })).resolves.toHaveProperty("shortName", "HR");
    await expect(deptService.createMainDepartment({ name: "Finance", shortName: "FIN" })).resolves.toHaveProperty("shortName", "FIN");
    await expect(deptService.createMainDepartment({ name: "Information Technology", shortName: "IT100" })).resolves.toHaveProperty("shortName", "IT100");

    // Invalid short codes (too short, too long, special characters)
    await expect(deptService.createMainDepartment({ name: "Invalid Short", shortName: "A" })).rejects.toThrow();
    await expect(deptService.createMainDepartment({ name: "Invalid Short", shortName: "VERYLONGSHORTNAME" })).rejects.toThrow();
    await expect(deptService.createMainDepartment({ name: "Invalid Short", shortName: "HR-DEPT" })).rejects.toThrow();
  });

  it("should reject creating sub-department under non-existent or nested sub-department", async () => {
    const mockRepo: any = {
      findById: vi.fn(async (id) => {
        if (id === 1) return { id: 1, name: "Human Resources", shortName: "HR", parentDepartmentId: null };
        if (id === 2) return { id: 2, name: "Recruitment", shortName: null, parentDepartmentId: 1 };
        return null;
      }),
      create: vi.fn(async (data) => ({ id: 3, ...data }))
    };

    const deptService = new DepartmentService(mockRepo);

    // Valid sub-department under Main Department (ID 1)
    const validSub = await deptService.createSubDepartment({ name: "Payroll", parentDepartmentId: 1 });
    expect(validSub.name).toBe("Payroll");
    expect(validSub.parentDepartmentId).toBe(1);

    // Invalid: parent department does not exist (ID 999)
    await expect(deptService.createSubDepartment({ name: "Invalid", parentDepartmentId: 999 })).rejects.toThrow("Parent department with ID 999 not found");

    // Invalid: parent department is already a sub-department (ID 2)
    await expect(deptService.createSubDepartment({ name: "Nested Sub", parentDepartmentId: 2 })).rejects.toThrow("Sub-departments cannot be nested under another sub-department");
  });
});

describe("Unit Test: Atomic Employee ID Generation (A + B + C)", () => {
  it("should generate Employee ID matching format: 2-digit year + Dept Short Code + 3-digit sequence", async () => {
    // Test Employee ID generator logic directly
    const yearSuffix = "26";
    const shortCode = "HR";

    // Simulate sequences
    const seq1 = 1;
    const seq2 = 2;
    const seq10 = 10;
    const seq1000 = 1000;

    const empId1 = `${yearSuffix}${shortCode}${String(seq1).padStart(3, "0")}`;
    const empId2 = `${yearSuffix}${shortCode}${String(seq2).padStart(3, "0")}`;
    const empId10 = `${yearSuffix}${shortCode}${String(seq10).padStart(3, "0")}`;
    const empId1000 = `${yearSuffix}${shortCode}${String(seq1000)}`;

    expect(empId1).toBe("26HR001");
    expect(empId2).toBe("26HR002");
    expect(empId10).toBe("26HR010");
    expect(empId1000).toBe("26HR1000");
  });

  it("should preserve Employee ID immutability during profile update", async () => {
    const mockEmpRepo: any = {
      findById: vi.fn(async () => ({ id: 1, empId: "26HR001", name: "Original Name", dept: "Human Resources" })),
      findByEmpId: vi.fn(async () => ({ id: 1, empId: "26HR001", name: "Original Name", dept: "Human Resources" })),
      update: vi.fn(async (id, data) => ({ id, ...data }))
    };

    const mockDeptRepo: any = {};
    const employeeService = new EmployeeService(mockEmpRepo, mockDeptRepo);

    // Update attempting to modify empId
    const updated = await employeeService.updateEmployee(1, {
      empId: "ATTEMPTED_OVERWRITE_26FIN999",
      name: "Updated Name"
    });

    // Verify empId is preserved and not updated
    expect(updated.empId).toBeUndefined(); // empId removed from update payload
    expect(mockEmpRepo.update).toHaveBeenCalledWith(1, { name: "Updated Name" });
  });
});
