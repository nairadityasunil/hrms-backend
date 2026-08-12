import { describe, it, expect } from "vitest";
import { PasswordService } from "../../utils/PasswordService";
import { TokenService } from "../../utils/TokenService";

describe("Unit Test: Password & Security Service", () => {
  it("should correctly hash and verify passwords", async () => {
    const password = "Password@123";
    const hash = await PasswordService.hashPassword(password);

    expect(hash).toBeDefined();
    expect(hash).not.toEqual(password);

    const isMatch = await PasswordService.comparePassword(password, hash);
    expect(isMatch).toBe(true);

    const isWrongMatch = await PasswordService.comparePassword("WrongPassword!", hash);
    expect(isWrongMatch).toBe(false);
  });

  it("should validate password complexity policy", () => {
    const valid = PasswordService.validatePasswordPolicy("Password@123");
    expect(valid.isValid).toBe(true);

    const weak = PasswordService.validatePasswordPolicy("12345");
    expect(weak.isValid).toBe(false);
  });
});

describe("Unit Test: Token Service Claims", () => {
  it("should generate valid Access Tokens with RBAC claims", () => {
    const payload = {
      sub: "14",
      empId: "ESB-1001",
      email: "yash.raval@espark.com",
      tenantId: "default_tenant",
      tokenVersion: 1,
      roles: ["Admin"],
      permissions: ["employee.read", "employee.create"],
      sessionId: "sess_test123"
    };

    const token = TokenService.generateAccessToken(payload);
    expect(token).toBeDefined();

    const decoded = TokenService.verifyAccessToken(token);
    expect(decoded.sub).toEqual("14");
    expect(decoded.email).toEqual("yash.raval@espark.com");
    expect(decoded.roles).toContain("Admin");
  });
});
