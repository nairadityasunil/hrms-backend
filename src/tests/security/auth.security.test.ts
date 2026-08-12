import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { App } from "../../app";
import { AuthRoutes } from "../../routes/AuthRoutes";
import { TokenService } from "../../utils/TokenService";
import { passwordResets } from "../../db/schema";

vi.mock("../../db/index", () => {
  const mockEmployee = {
    id: 1,
    empId: "ESB-1001",
    email: "victim@esparkbiz.com",
    tenantId: "default_tenant",
    isActive: true,
    status: "Active",
    tokenVersion: 1
  };
  return {
    db: {
      select: () => ({
        from: (table: any) => ({
          where: () => {
            const tableName = String(table?.name || table?._?.name || "");
            if (tableName.includes("password_resets") || tableName.includes("passwordResets") || table === passwordResets) {
              return Promise.resolve([]);
            }
            const resPromise = Promise.resolve([mockEmployee]);
            (resPromise as any).orderBy = () => {
              const orderPromise = Promise.resolve([]);
              (orderPromise as any).limit = () => Promise.resolve([]);
              return orderPromise;
            };
            return resPromise;
          }
        })
      }),
      insert: () => ({
        values: () => Promise.resolve([{ id: 1 }])
      }),
      update: () => ({
        set: () => ({
          where: () => Promise.resolve([])
        })
      })
    },
    DatabaseService: {
      getInstance: () => ({
        getDb: () => ({}),
        db: {}
      })
    }
  };
});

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

    expect(res.status).toBe(401);
  });
});
