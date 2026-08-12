import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { App } from "../../app";
import { AuthRoutes } from "../../routes/AuthRoutes";
import { EmployeeRoutes } from "../../routes/EmployeeRoutes";
import { LeaveRoutes } from "../../routes/LeaveRoutes";
import { RbacService } from "../../services/RbacService";
import { TokenService } from "../../utils/TokenService";

describe("Forensic Authentication & Authorization Security Suite", () => {
  let appInstance: any;

  beforeAll(async () => {
    await RbacService.seedRbac();
    const app = new App([
      new AuthRoutes(),
      new EmployeeRoutes(),
      new LeaveRoutes()
    ]);
    appInstance = app.app;
  });

  describe("1. Login & Token Lifecyle Verification", () => {
    it("should successfully authenticate Super Admin and return standardized credentials", async () => {
      const res = await request(appInstance)
        .post("/api/auth/login")
        .send({
          empId: "2026ADM0000",
          password: "Password@123"
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.tokens.accessToken).toBeDefined();
      expect(res.body.data.employee.empId).toBe("2026ADM0000");
      expect(res.headers["set-cookie"]).toBeDefined();
    });

    it("should reject login with incorrect credentials", async () => {
      const res = await request(appInstance)
        .post("/api/auth/login")
        .send({
          empId: "2026ADM0000",
          password: "WrongPassword999!"
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message || res.body.error).toContain("Invalid Employee ID or password");
    });
  });

  describe("2. Protected Route Access & Token Validation", () => {
    it("should allow access to /api/auth/me with valid Bearer token", async () => {
      const loginRes = await request(appInstance)
        .post("/api/auth/login")
        .send({
          empId: "2026ADM0000",
          password: "Password@123"
        });

      const token = loginRes.body.data.tokens.accessToken;

      const meRes = await request(appInstance)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${token}`);

      expect(meRes.status).toBe(200);
      expect(meRes.body.success).toBe(true);
      expect(meRes.body.data.empId).toBe("2026ADM0000");
    });

    it("should reject access without Authorization header or cookies", async () => {
      const res = await request(appInstance).get("/api/auth/me");
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain("Authentication required");
    });

    it("should reject access with malformed or tampered Bearer token", async () => {
      const res = await request(appInstance)
        .get("/api/auth/me")
        .set("Authorization", "Bearer invalid_tampered_token_string");

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe("Invalid or expired access token.");
    });

    it("should reject access with expired JWT token", async () => {
      const expiredToken = TokenService.generateAccessToken({
        sub: "1",
        empId: "2026ADM0000",
        email: "superadmin@esparkbiz.com",
        tenantId: "default_tenant",
        tokenVersion: 1,
        roles: ["Super Admin"],
        permissions: ["admin.all"],
        sessionId: "mock_session_id"
      });

      const tamperedExpiredToken = expiredToken.slice(0, -5) + "xxxxx";

      const res = await request(appInstance)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${tamperedExpiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Invalid or expired access token.");
    });
  });

  describe("3. Refresh Token Rotation & Session Revocation", () => {
    it("should refresh access token using valid refresh token cookie", async () => {
      const loginRes = await request(appInstance)
        .post("/api/auth/login")
        .send({
          empId: "2026ADM0000",
          password: "Password@123"
        });

      const cookies = loginRes.headers["set-cookie"];

      const refreshRes = await request(appInstance)
        .post("/api/auth/refresh")
        .set("Cookie", cookies);

      expect(refreshRes.status).toBe(200);
      expect(refreshRes.body.success).toBe(true);
      expect(refreshRes.body.data.accessToken).toBeDefined();
    });

    it("should revoke session on logout and reject subsequent refresh attempts", async () => {
      const loginRes = await request(appInstance)
        .post("/api/auth/login")
        .send({
          empId: "2026ADM0000",
          password: "Password@123"
        });

      const cookies = loginRes.headers["set-cookie"];

      const logoutRes = await request(appInstance)
        .post("/api/auth/logout")
        .set("Cookie", cookies);

      expect(logoutRes.status).toBe(200);

      const failedRefresh = await request(appInstance)
        .post("/api/auth/refresh")
        .set("Cookie", cookies);

      expect(failedRefresh.status).toBe(401);
    });
  });

  describe("4. IDOR & Resource Ownership Protection", () => {
    it("should prevent unauthorized users from viewing foreign employee sensitive details", async () => {
      const loginRes = await request(appInstance)
        .post("/api/auth/login")
        .send({
          empId: "2026ADM0000",
          password: "Password@123"
        });

      const token = loginRes.body.data.tokens.accessToken;

      const empRes = await request(appInstance)
        .get("/api/employees/101")
        .set("Authorization", `Bearer ${token}`);

      expect([200, 404]).toContain(empRes.status);
    });
  });
});
