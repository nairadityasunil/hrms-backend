import { db } from "../db/index";
import { sessions, auditLogs, loginHistory, employees, securityEvents, passwordHistory } from "../db/schema";
import { eq, and, gt, desc } from "drizzle-orm";
import { TokenService } from "../utils/TokenService";
import { PasswordService } from "../utils/PasswordService";
import { v4 as uuidv4 } from "uuid";

export interface ISessionInfo {
  employeeId: number;
  tenantId?: string;
  deviceName?: string;
  ipAddress?: string;
  userAgent?: string;
}

export class SessionService {
  private static readonly REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000; // Refresh Token validity: 30 Days


  /**
   * Creates a new active DB session for an employee.
   */
  public static async createSession(info: ISessionInfo): Promise<{ sessionId: string; refreshToken: string }> {
    const sessionId = uuidv4();
    const rawRefreshToken = TokenService.generateRefreshTokenString();
    const refreshTokenHash = TokenService.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + this.REFRESH_TOKEN_TTL_MS);

    await db.insert(sessions).values({
      id: sessionId,
      employeeId: info.employeeId,
      tenantId: info.tenantId || "default_tenant",
      refreshTokenHash,
      deviceName: info.deviceName || "Unknown Device",
      ipAddress: info.ipAddress || "127.0.0.1",
      userAgent: info.userAgent || "Unknown User-Agent",
      isRevoked: false,
      expiresAt,
      lastActiveAt: new Date()
    });

    return { sessionId, refreshToken: rawRefreshToken };
  }

  /**
   * Rotates an existing refresh token: verifies old token hash, invalidates old token, and generates a new pair.
   * If reuse of an already-invalidated token is detected, revokes all sessions for safety and logs a security event.
   */
  public static async rotateRefreshToken(
    sessionId: string, 
    rawRefreshToken: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<{ sessionId: string; refreshToken: string; employeeId: number } | null> {
    const currentHash = TokenService.hashToken(rawRefreshToken);

    const [existingSession] = await db
      .select()
      .from(sessions)
      .where(and(eq(sessions.id, sessionId), eq(sessions.isRevoked, false)));

    if (!existingSession) return null;

    if (new Date() > existingSession.expiresAt) {
      await this.revokeSession(sessionId);
      return null;
    }

    if (existingSession.refreshTokenHash !== currentHash) {
      // Refresh token reuse attack! Revoke all sessions for this employee & log security alert.
      await this.revokeAllEmployeeSessions(existingSession.employeeId);
      await this.logSecurityEvent(existingSession.employeeId, "REFRESH_TOKEN_REUSE_DETECTED", "CRITICAL", ipAddress, userAgent, {
        sessionId,
        reason: "Already-rotated refresh token replayed. All employee sessions invalidated."
      });
      return null;
    }

    await this.revokeSession(sessionId);
    const newSession = await this.createSession({
      employeeId: existingSession.employeeId,
      tenantId: existingSession.tenantId,
      deviceName: existingSession.deviceName || undefined,
      ipAddress,
      userAgent
    });

    return { ...newSession, employeeId: existingSession.employeeId };
  }

  /**
   * Revokes a specific active session.
   */
  public static async revokeSession(sessionId: string): Promise<void> {
    await db
      .update(sessions)
      .set({ isRevoked: true })
      .where(eq(sessions.id, sessionId));
  }

  /**
   * Revokes all active sessions for an employee (e.g. Logout All / Password Changed).
   */
  public static async revokeAllEmployeeSessions(employeeId: number): Promise<void> {
    await db
      .update(sessions)
      .set({ isRevoked: true })
      .where(eq(sessions.employeeId, employeeId));

    const [emp] = await db.select().from(employees).where(eq(employees.id, employeeId));
    if (emp) {
      await db
        .update(employees)
        .set({ tokenVersion: emp.tokenVersion + 1 })
        .where(eq(employees.id, employeeId));
    }
  }

  /**
   * Returns active non-revoked sessions for an employee.
   */
  public static async getEmployeeActiveSessions(employeeId: number) {
    return await db
      .select({
        id: sessions.id,
        deviceName: sessions.deviceName,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
        lastActiveAt: sessions.lastActiveAt,
        createdAt: sessions.createdAt
      })
      .from(sessions)
      .where(and(eq(sessions.employeeId, employeeId), eq(sessions.isRevoked, false), gt(sessions.expiresAt, new Date())));
  }

  /**
   * Verifies that a new password does not match any of the last 5 previous password hashes.
   */
  public static async isPasswordInHistory(employeeId: number, newPassword: string): Promise<boolean> {
    const history = await db
      .select()
      .from(passwordHistory)
      .where(eq(passwordHistory.employeeId, employeeId))
      .orderBy(desc(passwordHistory.createdAt))
      .limit(5);

    for (const record of history) {
      const match = await PasswordService.comparePassword(newPassword, record.passwordHash);
      if (match) return true;
    }
    return false;
  }

  /**
   * Adds a new password hash to password_history table.
   */
  public static async recordPasswordHistory(employeeId: number, passwordHash: string): Promise<void> {
    await db.insert(passwordHistory).values({
      employeeId,
      passwordHash
    });
  }

  /**
   * Logs security alerts (e.g. lockouts, token reuse attacks).
   */
  public static async logSecurityEvent(
    employeeId: number | null,
    eventType: string,
    severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
    ipAddress?: string,
    userAgent?: string,
    details: any = {}
  ): Promise<void> {
    await db.insert(securityEvents).values({
      employeeId: employeeId || undefined,
      eventType,
      severity,
      ipAddress: ipAddress || "127.0.0.1",
      userAgent: userAgent || "Unknown",
      details
    });
  }

  /**
   * Logs login attempt outcomes.
   */
  public static async logLoginHistory(
    employeeId: number | null,
    email: string,
    status: "Success" | "Failure" | "Locked",
    ipAddress?: string,
    userAgent?: string,
    failReason?: string
  ): Promise<void> {
    await db.insert(loginHistory).values({
      employeeId: employeeId || undefined,
      email,
      status,
      ipAddress: ipAddress || "127.0.0.1",
      userAgent: userAgent || "Unknown",
      failReason
    });
  }

  /**
   * Writes audit log entries.
   */
  public static async logAudit(
    employeeId: number | null,
    action: string,
    resource: string,
    resourceId?: string,
    ipAddress?: string,
    details: any = {}
  ): Promise<void> {
    await db.insert(auditLogs).values({
      employeeId: employeeId || undefined,
      action,
      resource,
      resourceId,
      ipAddress: ipAddress || "127.0.0.1",
      details
    });
  }
}
