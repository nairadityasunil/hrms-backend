/**
 * Employee RBAC & Security Integration Test Suite
 * Phase 6: RBAC Certification + Phase 10: Security Certification
 *
 * Tests JWT authentication enforcement and granular RBAC permission guards
 * at the HTTP layer via Supertest.
 *
 * Strategy:
 *   - For "no token" / "expired token" / "tampered token" scenarios: no mock needed.
 *     AuthMiddleware rejects these before hitting the DB.
 *
 *   - For "wrong permission" (role-based 403) scenarios: We forge a structurally
 *     valid JWT using TokenService and vi.mock() the database lookup inside
 *     AuthMiddleware so the employee/session checks pass, then the permission
 *     guard (requirePermission) rejects based on the JWT's permissions array.
 *
 * Coverage:
 *   [SEC-EMP-001] Missing Authorization header → 401
 *   [SEC-EMP-002] Expired JWT → 401
 *   [SEC-EMP-003] Tampered/invalid JWT signature → 401
 *   [SEC-EMP-004] No permissions (empty array) → 403 on protected route
 *   [SEC-EMP-005] Guest role (employee.read only) attempting POST → 403
 *   [SEC-EMP-006] Employee role attempting DELETE → 403
 *   [SEC-EMP-007] Finance role attempting POST (employee.create) → 403
 *   [SEC-EMP-008] Super Admin (admin.all) bypasses requirePermission → passes auth layer
 *   [SEC-EMP-009] HR role has employee.create permission → passes auth layer
 */
import { describe, it, expect, vi, beforeAll } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";
import { App } from "../../app";
import { EmployeeRoutes } from "../../routes/EmployeeRoutes";
import { TokenService } from "../../utils/TokenService";

// ─── Mock DB module: AuthMiddleware calls db.select() for employee + session ──
// We stub the drizzle db object so tests never need a live PostgreSQL connection.
vi.mock("../../db/index", () => {
  const mockEmployee = {
    id: 1,
    empId: "TEST-001",
    email: "test@org.com",
    tenantId: "default_tenant",
    isActive: true,
    status: "Active",
    tokenVersion: 1
  };
  const mockSession = {
    id: "sess_test_001",
    employeeId: 1,
    tenantId: "default_tenant",
    isRevoked: false,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000) // 1 hour from now
  };

  // drizzle chain: db.select().from().where() or db.select().from().where(and(...))
  const makeChain = (returnValue: any[]) => ({
    select: () => ({
      from: () => ({
        where: () => Promise.resolve(returnValue),
        // Handle: .from().where(and()) — same shape
      })
    })
  });

  let callCount = 0;
  return {
    db: {
      select: () => {
        return {
          from: () => ({
            where: () => {
              callCount++;
              if (callCount % 2 === 0) {
                return Promise.resolve([mockSession]);
              }
              return Promise.resolve([mockEmployee]);
            }
          })
        };
      }
    },
    DatabaseService: {
      getInstance: () => ({
        getDb: () => ({}),
        db: {}
      })
    }
  };
});

// ─── Build test JWT payloads ──────────────────────────────────────────────────
const JWT_SECRET = "test_jwt_access_secret_123891!";

function makeToken(permissions: string[], roles: string[], tokenVersion = 1) {
  return TokenService.generateAccessToken({
    sub: "1",
    empId: "TEST-001",
    email: "test@org.com",
    tenantId: "default_tenant",
    tokenVersion,
    roles,
    permissions,
    sessionId: "sess_test_001"
  });
}

function makeExpiredToken() {
  return jwt.sign(
    { sub: "1", empId: "TEST-001", email: "test@org.com" },
    JWT_SECRET,
    { expiresIn: -1, issuer: "one-espark-auth-service", audience: "one-espark-api" }
  );
}

function makeTamperedToken() {
  const valid = makeToken(["employee.read"], ["Employee"]);
  // Corrupt the signature section (last segment)
  const parts = valid.split(".");
  parts[2] = parts[2].slice(0, -4) + "FAKE";
  return parts.join(".");
}

// ─── Bootstrap Express app with only Employee routes ─────────────────────────
let appInstance: any;
beforeAll(() => {
  appInstance = new App([new EmployeeRoutes()]).app;
});

const BASE_URL = "/api/employees";

describe("Integration Test: Employee RBAC & Security Certification", () => {

  // ── [SEC-EMP-001] No token ─────────────────────────────────────────────────
  it("[SEC-EMP-001] Missing Authorization header → 401", async () => {
    const res = await request(appInstance).get(BASE_URL);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("Authentication required");
  });

  // ── [SEC-EMP-002] Expired JWT ─────────────────────────────────────────────
  it("[SEC-EMP-002] Expired JWT → 401", async () => {
    const expiredToken = makeExpiredToken();
    const res = await request(appInstance)
      .get(BASE_URL)
      .set("Authorization", `Bearer ${expiredToken}`);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("Invalid or expired");
  });

  // ── [SEC-EMP-003] Tampered JWT ────────────────────────────────────────────
  it("[SEC-EMP-003] Tampered JWT signature → 401", async () => {
    const tamperedToken = makeTamperedToken();
    const res = await request(appInstance)
      .get(BASE_URL)
      .set("Authorization", `Bearer ${tamperedToken}`);
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  // ── [SEC-EMP-004] Guest: no employee.create permission ────────────────────
  it("[SEC-EMP-004] Guest role (employee.read only) attempting POST /api/employees → 403", async () => {
    const token = makeToken(["employee.read", "notification.read"], ["Guest"]);
    const res = await request(appInstance)
      .post(BASE_URL)
      .set("Authorization", `Bearer ${token}`)
      .send({
        empId: "EMP-NEW",
        name: "New Emp",
        firstName: "New",
        lastName: "Emp",
        email: "new@org.com",
        dept: "Engineering",
        designation: "Dev"
      });
    // Auth layer passes (valid JWT + active employee/session via mock)
    // requirePermission("employee.create") rejects → 403
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("Forbidden");
  });

  // ── [SEC-EMP-005] Employee role: no employee.delete permission ────────────
  it("[SEC-EMP-005] Employee role attempting DELETE /api/employees/:id → 403", async () => {
    const token = makeToken(
      ["employee.read", "attendance.read", "leave.apply", "expense.create"],
      ["Employee"]
    );
    const res = await request(appInstance)
      .delete(`${BASE_URL}/5`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("Forbidden");
    expect(res.body.error).toContain("employee.delete");
  });

  // ── [SEC-EMP-006] Finance role: no employee.create permission ─────────────
  it("[SEC-EMP-006] Finance role attempting POST /api/employees → 403", async () => {
    const token = makeToken(
      ["employee.read", "expense.read", "expense.approve"],
      ["Finance"]
    );
    const res = await request(appInstance)
      .post(BASE_URL)
      .set("Authorization", `Bearer ${token}`)
      .send({
        empId: "EMP-FIN",
        name: "Finance Hack",
        firstName: "Finance",
        lastName: "Hack",
        email: "fin@org.com",
        dept: "Finance",
        designation: "Analyst"
      });
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  // ── [SEC-EMP-007] Employee role: no employee.update permission ────────────
  it("[SEC-EMP-007] Employee role attempting PUT /api/employees/:id → 403", async () => {
    const token = makeToken(
      ["employee.read", "attendance.read"],
      ["Employee"]
    );
    const res = await request(appInstance)
      .put(`${BASE_URL}/1`)
      .set("Authorization", `Bearer ${token}`)
      .send({ dept: "New Dept" });
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("employee.update");
  });

  // ── [SEC-EMP-008] Super Admin bypass ──────────────────────────────────────
  it("[SEC-EMP-008] Super Admin (admin.all) bypasses requirePermission check", async () => {
    const token = makeToken(["admin.all", "employee.read"], ["Super Admin"]);
    const res = await request(appInstance)
      .get(BASE_URL)
      .set("Authorization", `Bearer ${token}`);
    // Super Admin bypasses requirePermission → reaches EmployeeController
    // DB is down (mocked) so EmployeeRepository will fail → 500
    // But importantly: NOT 401 and NOT 403
    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(403);
  });

  // ── [SEC-EMP-009] HR role has employee.create → bypasses permission guard ──
  it("[SEC-EMP-009] HR role with employee.create passes permission guard", async () => {
    const token = makeToken(
      ["employee.read", "employee.create", "employee.update", "ats.manage"],
      ["HR"]
    );
    const res = await request(appInstance)
      .post(BASE_URL)
      .set("Authorization", `Bearer ${token}`)
      .send({
        empId: "EMP-HR01",
        name: "HR Created",
        firstName: "HR",
        lastName: "Created",
        email: "hr.create@org.com",
        dept: "Engineering",
        designation: "Junior Dev"
      });
    // Permission guard passes → reaches service/repository → DB error expected (no real DB)
    // Critically: NOT 401 and NOT 403
    expect(res.status).not.toBe(401);
    expect(res.status).not.toBe(403);
  });

  // ── [SEC-EMP-010] Permission escalation: inject permissions into JWT ───────
  it("[SEC-EMP-010] JWT with no permissions cannot access employee.delete endpoint", async () => {
    const token = makeToken([], ["Guest"]);
    const res = await request(appInstance)
      .delete(`${BASE_URL}/1`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });
});
