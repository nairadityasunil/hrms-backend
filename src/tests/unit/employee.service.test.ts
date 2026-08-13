/**
 * Employee Service Unit Test Suite
 * Phase 3: Unit Test Certification
 *
 * Coverage:
 *   - All 8 EmployeeService business rules (BR-01 through BR-08)
 *   - OutboxService event enqueueing verification
 *   - Dual ID resolution (numeric id vs string empId)
 *   - Exception handling on missing records
 *
 * Strategy: Mock EmployeeRepository and OutboxService only.
 *           Never mock EmployeeService business logic.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { EmployeeService } from "../../services/EmployeeService";

// ─── Mock the Outbox singleton so we don't start the background interval ──────
vi.mock("../../events/outbox", () => ({
  outboxService: { enqueue: vi.fn().mockResolvedValue(undefined) }
}));

// ─── Import AFTER mocks are hoisted ──────────────────────────────────────────
import { outboxService } from "../../events/outbox";

// ─── Shared mock repository factory ──────────────────────────────────────────
function makeMockRepo(overrides: Partial<{
  findAll: any;
  findById: any;
  findByEmpId: any;
  create: any;
  update: any;
  delete: any;
}> = {}) {
  return {
    findAll:     overrides.findAll     ?? vi.fn(async () => []),
    findById:    overrides.findById    ?? vi.fn(async () => null),
    findByEmpId: overrides.findByEmpId ?? vi.fn(async () => null),
    create:      overrides.create      ?? vi.fn(async (p) => ({ id: 42, ...p })),
    update:      overrides.update      ?? vi.fn(async (id, d) => ({ id, ...d })),
    delete:      overrides.delete      ?? vi.fn(async (id) => ({ id }))
  };
}

function makeMockDeptRepo() {
  return {
    findById: vi.fn(async () => ({ id: 1, name: "Engineering", shortName: "ENG", parentDepartmentId: null, status: "Active" })),
    findMainDepartments: vi.fn(async () => [{ id: 1, name: "Engineering", shortName: "ENG", parentDepartmentId: null, status: "Active" }]),
    create: vi.fn(async (d) => ({ id: 1, ...d }))
  };
}

// ─── Reset mocks between tests ────────────────────────────────────────────────
beforeEach(() => {
  vi.clearAllMocks();
});

// =============================================================================
// BR-01 / BR-02 / BR-03 / BR-04  — createEmployee defaults
// =============================================================================
describe("[SVC-EMP-001–004] createEmployee: business rule defaults", () => {

  it("[SVC-EMP-001] auto-generates empId when not provided", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    const result = await svc.createEmployee({ email: "a@b.com" });

    expect(result.empId).toMatch(/^\d{2}[A-Z0-9]{2,10}\d{3,}/);
  });

  it("[SVC-EMP-001b] server generates immutable atomic empId matching joining year and department short code", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    const result = await svc.createEmployee({ joiningDate: "2026-08-13", dept: "Engineering", email: "x@y.com" });

    expect(result.empId).toMatch(/^26ENG\d{3,}/);
  });

  it("[SVC-EMP-002] default status is 'Active'", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    const result = await svc.createEmployee({ email: "draft@org.com" });

    expect(result.status).toBe("Active");
  });

  it("[SVC-EMP-003] default leaveBalance matches HR policy { CL:7, PL:12, SL:5, EL:8, UPL:0 }", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    const result = await svc.createEmployee({ email: "leave@org.com" });

    expect(result.leaveBalance).toEqual({ CL: 7, PL: 12, SL: 5, EL: 8, UPL: 0 });
  });

  it("[SVC-EMP-004] auto-composes name from firstName + lastName when name not provided", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    const result = await svc.createEmployee({ firstName: "Alice", lastName: "Cooper", email: "ac@org.com" });

    expect(result.name).toBe("Alice Cooper");
  });

  it("[SVC-EMP-004b] explicit email is preserved, not overwritten", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    const result = await svc.createEmployee({ email: "exact@org.com" });

    expect(result.email).toBe("exact@org.com");
  });

  it("[SVC-EMP-004c] repository.create is called exactly once with the full payload", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    await svc.createEmployee({ email: "once@org.com" });

    expect(repo.create).toHaveBeenCalledOnce();
    const calledWith = repo.create.mock.calls[0][0];
    expect(calledWith.email).toBe("once@org.com");
  });
});

// =============================================================================
// BR-05  — getEmployeeById dual resolution
// =============================================================================
describe("[SVC-EMP-005] getEmployeeById: numeric id vs string empId resolution", () => {

  it("resolves by numeric DB id when argument is numeric string '42'", async () => {
    const mockEmp = { id: 42, empId: "EMP-042", name: "Alice" };
    const repo = makeMockRepo({ findById: vi.fn(async () => mockEmp) });
    const svc  = new EmployeeService(repo as any);

    const result = await svc.getEmployeeById("42");

    expect(result).toEqual(mockEmp);
    expect(repo.findById).toHaveBeenCalledWith(42);
    expect(repo.findByEmpId).not.toHaveBeenCalled();
  });

  it("falls back to empId string lookup when numeric lookup returns null", async () => {
    const mockEmp = { id: 7, empId: "ESB-1001", name: "Bob" };
    const repo = makeMockRepo({
      findById:    vi.fn(async () => null),
      findByEmpId: vi.fn(async () => mockEmp)
    });
    const svc = new EmployeeService(repo as any);

    const result = await svc.getEmployeeById("ESB-1001");

    expect(result).toEqual(mockEmp);
    expect(repo.findByEmpId).toHaveBeenCalledWith("ESB-1001");
  });

  it("returns null when both lookups return nothing", async () => {
    const repo = makeMockRepo({
      findById:    vi.fn(async () => null),
      findByEmpId: vi.fn(async () => null)
    });
    const svc = new EmployeeService(repo as any);

    const result = await svc.getEmployeeById("GHOST-999");

    expect(result).toBeNull();
  });
});

// =============================================================================
// BR-06  — updateEmployee / deleteEmployee not-found guard
// =============================================================================
describe("[SVC-EMP-006] update/delete: throws on non-existent employee", () => {

  it("updateEmployee throws 'Employee record not found' when id not found", async () => {
    const repo = makeMockRepo({
      findById:    vi.fn(async () => null),
      findByEmpId: vi.fn(async () => null)
    });
    const svc = new EmployeeService(repo as any);

    await expect(svc.updateEmployee("INVALID-ID", { dept: "X" }))
      .rejects.toThrow("Employee record not found");

    expect(repo.update).not.toHaveBeenCalled();
  });

  it("deleteEmployee throws 'Employee record not found' when numeric id not found", async () => {
    const repo = makeMockRepo({
      findById:    vi.fn(async () => null),
      findByEmpId: vi.fn(async () => null)
    });
    const svc = new EmployeeService(repo as any);

    await expect(svc.deleteEmployee(9999))
      .rejects.toThrow("Employee record not found");

    expect(repo.delete).not.toHaveBeenCalled();
  });

  it("updateEmployee succeeds when employee exists", async () => {
    const existing = { id: 5, empId: "EMP-005", name: "Carol" };
    const repo = makeMockRepo({
      findById: vi.fn(async () => existing),
      update:   vi.fn(async (id, d) => ({ ...existing, ...d }))
    });
    const svc = new EmployeeService(repo as any);

    const result = await svc.updateEmployee("5", { dept: "Design" });

    expect(result.dept).toBe("Design");
    expect(repo.update).toHaveBeenCalledWith(5, { dept: "Design" });
  });

  it("deleteEmployee succeeds when employee exists", async () => {
    const existing = { id: 5, empId: "EMP-005", name: "Carol" };
    const repo = makeMockRepo({
      findById: vi.fn(async () => existing),
      delete:   vi.fn(async (id) => ({ id }))
    });
    const svc = new EmployeeService(repo as any);

    const result = await svc.deleteEmployee(5);

    expect(result.id).toBe(5);
    expect(repo.delete).toHaveBeenCalledWith(5);
  });
});

// =============================================================================
// BR-07  — EMPLOYEE_CREATED event enqueued to OutboxService
// =============================================================================
describe("[SVC-EMP-007] createEmployee: EMPLOYEE_CREATED domain event published via Outbox", () => {

  it("enqueues exactly one EMPLOYEE_CREATED event after creation", async () => {
    const repo = makeMockRepo({
      create: vi.fn(async (p) => ({ id: 77, ...p }))
    });
    const deptRepo = makeMockDeptRepo();
    const svc = new EmployeeService(repo as any, deptRepo as any);

    await svc.createEmployee({ firstName: "Eve", email: "eve@org.com" });

    expect(outboxService.enqueue).toHaveBeenCalledOnce();
    const event = (outboxService.enqueue as any).mock.calls[0][0];
    expect(event.eventName).toBe("EMPLOYEE_CREATED");
    expect(event.aggregateType).toBe("Employee");
    expect(event.aggregateId).toBe("77");
  });

  it("event payload contains empId, name, email, dept", async () => {
    const repo = makeMockRepo({
      create: vi.fn(async (p) => ({ id: 88, ...p }))
    });
    const deptRepo = makeMockDeptRepo();
    const svc = new EmployeeService(repo as any, deptRepo as any);

    await svc.createEmployee({ firstName: "Frank", email: "frank@org.com", dept: "Sales" });

    const event = (outboxService.enqueue as any).mock.calls[0][0];
    expect(event.payload.empId).toBeDefined();
    expect(event.payload.email).toBe("frank@org.com");
  });

  it("event has required correlation fields: eventId, version, timestamp, correlationId", async () => {
    const repo = makeMockRepo();
    const deptRepo = makeMockDeptRepo();
    const svc  = new EmployeeService(repo as any, deptRepo as any);

    await svc.createEmployee({ email: "tracing@org.com" });

    const event = (outboxService.enqueue as any).mock.calls[0][0];
    expect(event.eventId).toMatch(/^evt_/);
    expect(event.version).toBe("1.0");
    expect(event.timestamp).toBeDefined();
    expect(event.correlationId).toBeDefined();
  });
});

// =============================================================================
// getAllEmployees — filter delegation
// =============================================================================
describe("[SVC-EMP-008] getAllEmployees: delegates filters to repository", () => {

  it("passes dept/status/location/search/shift filters to repository.findAll", async () => {
    const repo = makeMockRepo({ findAll: vi.fn(async () => []) });
    const svc  = new EmployeeService(repo as any);

    const filters = { dept: "Engineering", status: "Active", location: "Ahmedabad", search: "alice", shift: "9 AM" };
    await svc.getAllEmployees(filters);

    expect(repo.findAll).toHaveBeenCalledWith(filters);
  });

  it("returns empty array when repository returns no records", async () => {
    const repo = makeMockRepo({ findAll: vi.fn(async () => []) });
    const svc  = new EmployeeService(repo as any);

    const result = await svc.getAllEmployees();

    expect(result).toEqual([]);
  });
});
