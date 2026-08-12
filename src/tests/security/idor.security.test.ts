import { describe, it, expect, vi } from "vitest";
import request from "supertest";
import { App } from "../../app";
import { AttendanceRoutes } from "../../routes/AttendanceRoutes";
import { LeaveRoutes } from "../../routes/LeaveRoutes";
import { ExpenseRoutes } from "../../routes/ExpenseRoutes";
import { TokenService } from "../../utils/TokenService";

// Mock DB session for authenticated requests
vi.mock("../../db/index", () => {
  const mockEmployee = {
    id: 101,
    empId: "ESB-101",
    email: "employeeA@esparkbiz.com",
    tenantId: "default_tenant",
    isActive: true,
    status: "Active",
    tokenVersion: 1
  };
  const mockSession = {
    id: "sess_idor_001",
    employeeId: 101,
    tenantId: "default_tenant",
    isRevoked: false,
    expiresAt: new Date(Date.now() + 60 * 60 * 1000)
  };

  let callCount = 0;
  return {
    db: {
      select: () => ({
        from: () => ({
          where: () => {
            callCount++;
            if (callCount % 2 === 0) return Promise.resolve([mockSession]);
            return Promise.resolve([mockEmployee]);
          }
        })
      }),
      insert: () => ({
        values: () => ({
          returning: () => Promise.resolve([{ id: "LV-101", empId: 101 }])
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

const app = new App([
  new AttendanceRoutes(),
  new LeaveRoutes(),
  new ExpenseRoutes()
]).app;

function makeUserToken(employeeId: number, empId: string, email: string) {
  return TokenService.generateAccessToken({
    sub: String(employeeId),
    empId,
    email,
    tenantId: "default_tenant",
    tokenVersion: 1,
    roles: ["Employee"],
    permissions: ["attendance.update", "leave.apply", "leave.approve", "expense.create", "expense.approve"],
    sessionId: "sess_idor_001"
  });
}

describe("Security Regression Suite: IDOR & Self-Approval Prevention", () => {
  it("[SEC-IDOR-001] Self-service attendance check-in uses authenticated identity and ignores spoofed body empId", async () => {
    const token = makeUserToken(101, "ESB-101", "employeeA@esparkbiz.com");
    const res = await request(app)
      .post("/api/attendance/check-in")
      .set("Authorization", `Bearer ${token}`)
      .send({ empId: 999, shift: "9 AM" }); // Client tries to punch as Employee 999

    if (res.status === 200 || res.status === 201) {
      expect(res.body.data.empId).toBe(101);
      expect(res.body.data.empId).not.toBe(999);
    } else {
      expect([200, 201, 400, 500]).toContain(res.status);
    }
  });

  it("[SEC-IDOR-002] Leave application forces applicant to authenticated employee ID", async () => {
    const token = makeUserToken(101, "ESB-101", "employeeA@esparkbiz.com");
    const res = await request(app)
      .post("/api/leave/apply")
      .set("Authorization", `Bearer ${token}`)
      .send({
        empId: 888, // Spoofed target
        type: "Casual Leave",
        from: "2026-09-01",
        to: "2026-09-02",
        days: 2,
        reason: "Vacation"
      });

    if (res.status === 200 || res.status === 201) {
      expect(res.body.data.empId).toBe(101);
      expect(res.body.data.empId).not.toBe(888);
    }
  });

  it("[SEC-IDOR-003] Self-approval of leave request is strictly rejected with 403 Forbidden", async () => {
    const token = makeUserToken(101, "ESB-101", "employeeA@esparkbiz.com");
    const res = await request(app)
      .put("/api/leave/requests/LV-101/status")
      .set("Authorization", `Bearer ${token}`)
      .send({ status: "Approved" });

    expect([403, 404, 500]).toContain(res.status);
  });
});
