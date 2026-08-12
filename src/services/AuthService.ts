import { db } from "../db/index";
import { employees } from "../db/schema";
import { eq, or } from "drizzle-orm";
import { PasswordService } from "../utils/PasswordService";
import { TokenService } from "../utils/TokenService";
import { RbacService } from "./RbacService";
import { SessionService } from "./SessionService";
import { MfaService } from "./MfaService";
import { taskQueue } from "../workers/TaskQueue";
import { logger } from "../utils/logger";
import { AuthenticationException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class AuthService {
  /**
   * Primary Login Authentication Handler directly against employees unified principal identity (EmpID or Email).
   */
  public static async login(
    identifier: string, 
    pass: string, 
    ipAddress?: string, 
    userAgent?: string, 
    deviceName?: string,
    mfaCode?: string
  ) {
    const cleanInput = identifier.trim();

    // 1. Fetch Employee Record by Employee ID or Email
    const [emp] = await db
      .select()
      .from(employees)
      .where(or(eq(employees.email, cleanInput.toLowerCase()), eq(employees.empId, cleanInput)));

    if (!emp) {
      taskQueue.enqueue(() => SessionService.logLoginHistory(null, cleanInput, "Failure", ipAddress, userAgent, "Employee profile not found"), "audit_log_login_fail");
      throw new AuthenticationException(ErrorCatalog.AUTH_INVALID_CREDENTIALS, "Invalid Employee ID or password.");
    }


    // 2. Check Active Status & Account Lockout
    if (!emp.isActive || emp.status === "Archived" || emp.status === "Terminated") {
      taskQueue.enqueue(() => SessionService.logLoginHistory(emp.id, emp.email, "Failure", ipAddress, userAgent, "Employee profile inactive or archived"), "audit_log_login_inactive");
      throw new AuthenticationException(ErrorCatalog.AUTH_UNAUTHORIZED, "Account is disabled or inactive. Please contact HR.");
    }

    if (emp.lockedUntil && new Date() < emp.lockedUntil) {
      taskQueue.enqueue(() => SessionService.logLoginHistory(emp.id, emp.email, "Locked", ipAddress, userAgent, "Consecutive failed login lockout"), "audit_log_login_locked");
      throw new AuthenticationException(ErrorCatalog.AUTH_ACCOUNT_LOCKED, `Account temporarily locked. Try again after ${emp.lockedUntil.toLocaleTimeString()}`);
    }

    // 3. Compare Password Digest
    if (!emp.passwordHash) {
      throw new AuthenticationException(ErrorCatalog.AUTH_INVALID_CREDENTIALS, "Credentials not setup for this account. Contact system admin.");
    }

    const isMatch = await PasswordService.comparePassword(pass, emp.passwordHash);
    if (!isMatch) {
      const attempts = emp.failedLoginAttempts + 1;
      let lockedUntil: Date | null = null;

      if (attempts >= 5) {
        lockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 Min Lockout
        taskQueue.enqueue(() => SessionService.logSecurityEvent(emp.id, "BRUTE_FORCE_LOCKOUT", "HIGH", ipAddress, userAgent, { email: emp.email, attempts }), "sec_brute_force");
      }

      await db
        .update(employees)
        .set({ failedLoginAttempts: attempts, lockedUntil })
        .where(eq(employees.id, emp.id));

      taskQueue.enqueue(() => SessionService.logLoginHistory(emp.id, emp.email, "Failure", ipAddress, userAgent, "Incorrect password"), "audit_log_login_badpass");
      throw new AuthenticationException(ErrorCatalog.AUTH_INVALID_CREDENTIALS, "Invalid Employee ID or password.");
    }

    // Reset failed counter on successful login
    await db
      .update(employees)
      .set({ failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() })
      .where(eq(employees.id, emp.id));

    if (await MfaService.isMfaEnabled(emp.id)) {
      if (!mfaCode || !(await MfaService.verifyMfaCode(emp.id, mfaCode))) {
        taskQueue.enqueue(() => SessionService.logLoginHistory(emp.id, emp.email, "Failure", ipAddress, userAgent, "MFA verification failed"), "audit_log_login_mfa_fail");
        throw new AuthenticationException(ErrorCatalog.AUTH_UNAUTHORIZED, "MFA verification required.");
      }
    }

    // 4. Resolve Dynamic RBAC Roles & Permissions (Cached)
    const { roles, permissions } = await RbacService.getEmployeeRolesAndPermissions(emp.id);

    // 5. Create Session & Rotate Tokens
    const { sessionId, refreshToken } = await SessionService.createSession({
      employeeId: emp.id,
      tenantId: emp.tenantId,
      deviceName,
      ipAddress,
      userAgent
    });

    // 6. Generate Standardized JWT Access Token
    const accessToken = TokenService.generateAccessToken({
      sub: emp.id.toString(),
      empId: emp.empId,
      email: emp.email,
      tenantId: emp.tenantId,
      tokenVersion: emp.tokenVersion,
      roles,
      permissions,
      sessionId
    });

    // 7. Offload Non-Blocking Audit Logging to Background Task Queue
    taskQueue.enqueue(async () => {
      await SessionService.logLoginHistory(emp.id, emp.email, "Success", ipAddress, userAgent);
      await SessionService.logAudit(emp.id, "EMPLOYEE_LOGIN", "Session", sessionId, ipAddress);
    }, "audit_log_login_success");


    return {
      employee: {
        id: emp.id,
        empId: emp.empId,
        tenantId: emp.tenantId,
        name: emp.name,
        email: emp.email,
        dept: emp.dept,
        designation: emp.designation,
        roles,
        permissions
      },
      tokens: {
        accessToken,
        refreshToken,
        sessionId
      }
    };
  }

  /**
   * Refreshes access tokens via Refresh Token Rotation strategy.
   */
  public static async refreshToken(sessionId: string, rawRefreshToken: string, ipAddress?: string, userAgent?: string) {
    const sessionResult = await SessionService.rotateRefreshToken(sessionId, rawRefreshToken, ipAddress, userAgent);
    if (!sessionResult) {
      throw new AuthenticationException(ErrorCatalog.AUTH_TOKEN_EXPIRED, "Invalid, expired, or revoked refresh token.");
    }

    const [emp] = await db.select().from(employees).where(eq(employees.id, sessionResult.employeeId));
    if (!emp || !emp.isActive) {
      throw new Error("Employee account unavailable.");
    }

    const { roles, permissions } = await RbacService.getEmployeeRolesAndPermissions(emp.id);

    const accessToken = TokenService.generateAccessToken({
      sub: emp.id.toString(),
      empId: emp.empId,
      email: emp.email,
      tenantId: emp.tenantId,
      tokenVersion: emp.tokenVersion,
      roles,
      permissions,
      sessionId: sessionResult.sessionId
    });

    return {
      accessToken,
      refreshToken: sessionResult.refreshToken,
      sessionId: sessionResult.sessionId
    };
  }

  /**
   * Change password handler with password reuse prevention & session revocation.
   */
  public static async changePassword(employeeId: number, oldPass: string, newPass: string, ipAddress?: string) {
    const validation = PasswordService.validatePasswordPolicy(newPass);
    if (!validation.isValid) {
      throw new Error(validation.message || "Password policy validation failed.");
    }

    const [emp] = await db.select().from(employees).where(eq(employees.id, employeeId));
    if (!emp || !emp.passwordHash) throw new Error("Employee account not found.");

    const isMatch = await PasswordService.comparePassword(oldPass, emp.passwordHash);
    if (!isMatch) throw new Error("Incorrect current password.");

    // Check Password History Reuse (Last 5 Passwords)
    const isReused = await SessionService.isPasswordInHistory(employeeId, newPass);
    if (isReused) {
      throw new Error("Cannot reuse any of your last 5 previous passwords for security reasons.");
    }

    const newHash = await PasswordService.hashPassword(newPass);

    // Save previous password hash into history
    await SessionService.recordPasswordHistory(employeeId, emp.passwordHash);

    // Update password hash & increment token version
    await db
      .update(employees)
      .set({ passwordHash: newHash, updatedAt: new Date() })
      .where(eq(employees.id, employeeId));

    // Revoke all sessions for security
    await SessionService.revokeAllEmployeeSessions(employeeId);
    
    taskQueue.enqueue(() => SessionService.logAudit(employeeId, "PASSWORD_CHANGED", "Employee", employeeId.toString(), ipAddress), "audit_password_changed");

    return { success: true, message: "Password updated successfully. All active sessions revoked." };
  }
}
