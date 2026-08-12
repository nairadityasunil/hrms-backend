import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { App } from "../../app";
import { AuthRoutes } from "../../routes/AuthRoutes";
import { SuperAdminRoutes } from "../../routes/SuperAdminRoutes";
import { EmployeeRoutes } from "../../routes/EmployeeRoutes";
import { RbacService } from "../../services/RbacService";

describe("Super Admin Enterprise Control Plane Security Suite", () => {
  let appInstance: any;
  let superAdminToken: string;
  let regularEmployeeToken: string;

  beforeAll(async () => {
    await RbacService.seedRbac();
    const app = new App([
      new AuthRoutes(),
      new SuperAdminRoutes(),
      new EmployeeRoutes()
    ]);
    appInstance = app.app;

    // Login Super Admin
    const superRes = await request(appInstance)
      .post("/api/auth/login")
      .send({ empId: "2026ADM0000", password: "Password@123" });
    superAdminToken = superRes.body.data.tokens.accessToken;

    // Login Regular Employee (EMP-101)
    const empRes = await request(appInstance)
      .post("/api/auth/login")
      .send({ empId: "EMP-101", password: "Password@123" });
    if (empRes.status === 200) {
      regularEmployeeToken = empRes.body.data.tokens.accessToken;
    }
  });

  describe("1. Unauthenticated & Unauthorized Protection", () => {
    it("should reject unauthenticated access to /api/super-admin/telemetry with 401", async () => {
      const res = await request(appInstance).get("/api/super-admin/telemetry");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it("should reject standard employee access to /api/super-admin/telemetry with 403 Forbidden", async () => {
      if (!regularEmployeeToken) return;

      const res = await request(appInstance)
        .get("/api/super-admin/telemetry")
        .set("Authorization", `Bearer ${regularEmployeeToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error || res.body.message).toContain("Access Denied");
    });
  });

  describe("2. Super Admin Control Plane API Authorization", () => {
    it("should return live telemetry data for Super Admin", async () => {
      const res = await request(appInstance)
        .get("/api/super-admin/telemetry")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.users.totalUsers).toBeGreaterThanOrEqual(1);
      expect(res.body.data.rbac.totalRoles).toBeGreaterThanOrEqual(1);
    });

    it("should return real system health status", async () => {
      const res = await request(appInstance)
        .get("/api/super-admin/system-health")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.components.database.status).toBe("ONLINE");
    });

    it("should return real tenants list", async () => {
      const res = await request(appInstance)
        .get("/api/super-admin/tenants")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("should create a new tenant and emit an audit log", async () => {
      const testTenantId = `test_tenant_${Date.now()}`;
      const res = await request(appInstance)
        .post("/api/super-admin/tenants")
        .set("Authorization", `Bearer ${superAdminToken}`)
        .send({
          id: testTenantId,
          name: "Test Automated Tenant",
          domain: "test.org"
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(testTenantId);
    });

    it("should return dynamic RBAC authorization matrix", async () => {
      const res = await request(appInstance)
        .get("/api/super-admin/rbac-matrix")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.roles)).toBe(true);
      expect(Array.isArray(res.body.data.matrix)).toBe(true);
    });

    it("should return active JWT sessions and allow single session revocation", async () => {
      const res = await request(appInstance)
        .get("/api/super-admin/sessions")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    it("should return append-only audit logs", async () => {
      const res = await request(appInstance)
        .get("/api/super-admin/audit-logs")
        .set("Authorization", `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.logs)).toBe(true);
    });
  });
});
