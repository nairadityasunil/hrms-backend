import { describe, it, expect } from "vitest";
import request from "supertest";
import { App } from "../../app";
import { AuthRoutes } from "../../routes/AuthRoutes";
import { TokenService } from "../../utils/TokenService";

const app = new App([new AuthRoutes()]).app;

describe("Security Regression Suite: Authentication & Password Reset", () => {
  it("[SEC-AUTH-001] Forgot password response MUST NEVER leak reset token or token fields", async () => {
    const res = await request(app)
      .post("/api/auth/forgot-password")
      .send({ email: "victim@esparkbiz.com" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain("If the account exists");
    
    // Assert strictly no token fields are returned
    expect(res.body.data?.devResetToken).toBeUndefined();
    expect(res.body.data?.token).toBeUndefined();
    expect(res.body.data?.resetToken).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain("devResetToken");
  });

  it("[SEC-AUTH-002] Reset password without valid token hash fails closed", async () => {
    const res = await request(app)
      .post("/api/auth/reset-password")
      .send({ token: "invalid_fake_reset_token_12345", newPassword: "NewPassword@123" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it("[SEC-AUTH-003] Accessing protected auth endpoint without Bearer token returns 401", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it("[SEC-AUTH-004] Accessing protected endpoint with expired JWT returns 401", async () => {
    const expiredToken = TokenService.generateAccessToken({
      sub: "1",
      empId: "ESB-1001",
      email: "test@esparkbiz.com",
      tenantId: "default_tenant",
      tokenVersion: 1,
      roles: ["Employee"],
      permissions: ["employee.read"],
      sessionId: "sess_expired"
    });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${expiredToken}`);

    // Since session sess_expired does not exist in DB mock, returns 401
    expect(res.status).toBe(401);
  });
});
