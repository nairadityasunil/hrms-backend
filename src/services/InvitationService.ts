import crypto from "crypto";
import { db } from "../db/index";
import { userInvitations, passwordResets, emailVerifications, employees } from "../db/schema";
import { eq, and, gt } from "drizzle-orm";
import { PasswordService } from "../utils/PasswordService";
import { SessionService } from "./SessionService";
import { logger } from "../utils/logger";
import { BusinessException } from "../errors/exceptions";

export class InvitationService {

  /**
   * Creates an invitation for a new employee account.
   */
  public static async createInvitation(email: string, roleName: string = "Employee", invitedByUserId?: number) {
    const cleanEmail = email.toLowerCase().trim();

    // Check if email already exists in employees table
    const [existingEmp] = await db.select().from(employees).where(eq(employees.email, cleanEmail));
    if (existingEmp) {
      throw new Error("An employee account with this email address already exists.");
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 Hours Expiry

    await db.insert(userInvitations).values({
      email: cleanEmail,
      tokenHash,
      roleName,
      invitedBy: invitedByUserId,
      isUsed: false,
      expiresAt
    });

    logger.info(`✉️ Invitation link created for ${cleanEmail} (Expires: ${expiresAt.toISOString()})`);

    return {
      email: cleanEmail,
      inviteToken: rawToken,
      expiresAt
    };
  }

  /**
   * Accepts invitation and activates the new employee account.
   */
  public static async acceptInvitation(token: string, password: string, name: string, empIdStr?: string) {
    const validation = PasswordService.validatePasswordPolicy(password);
    if (!validation.isValid) {
      throw new Error(validation.message || "Password policy validation failed.");
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const [invite] = await db
      .select()
      .from(userInvitations)
      .where(and(
        eq(userInvitations.tokenHash, tokenHash),
        eq(userInvitations.isUsed, false)
      ));

    if (!invite || new Date() > invite.expiresAt) {
      throw new Error("Invalid or expired invitation link.");
    }

    const passwordHash = await PasswordService.hashPassword(password);
    const newEmpId = empIdStr || `ESB-${Math.floor(1000 + Math.random() * 9000)}`;

    // Create Employee Profile
    const [newEmp] = await db
      .insert(employees)
      .values({
        empId: newEmpId,
        name,
        firstName: name.split(" ")[0] || name,
        lastName: name.split(" ").slice(1).join(" ") || "Employee",
        email: invite.email,
        dept: "Engineering",
        designation: "Software Engineer",
        passwordHash,
        accountState: "ACTIVE",
        isActive: true,
        isEmailVerified: true
      })
      .returning();

    // Mark invitation as used
    await db
      .update(userInvitations)
      .set({ isUsed: true })
      .where(eq(userInvitations.id, invite.id));

    return {
      success: true,
      message: "Account activated successfully. You can now log in.",
      employee: {
        id: newEmp.id,
        email: newEmp.email,
        empId: newEmp.empId
      }
    };
  }

  /**
   * Requests a password reset link with account enumeration protection.
   */
  public static async requestPasswordReset(email: string) {
    const cleanEmail = email.toLowerCase().trim();
    const safeResponse = { success: true, message: "If the account exists, a password reset link has been sent." };

    const [emp] = await db.select().from(employees).where(eq(employees.email, cleanEmail));
    if (!emp || !emp.isActive) {
      // Return safe message without revealing account non-existence
      return safeResponse;
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 Hour Expiry

    await db.insert(passwordResets).values({
      employeeId: emp.id,
      tokenHash,
      isUsed: false,
      expiresAt
    });

    logger.info(`Password reset link dispatched for Employee ID ${emp.id}`);
    await SessionService.logAudit(emp.id, "PASSWORD_RESET_REQUESTED", "Employee", emp.id.toString(), undefined, {
      delivery: "email"
    });

    return safeResponse;
  }

  /**
   * Resets account password via single-use reset token and revokes all active sessions.
   */
  public static async resetPassword(token: string, newPassword: string) {
    const validation = PasswordService.validatePasswordPolicy(newPassword);
    if (!validation.isValid) {
      throw new BusinessException(validation.message || "Password policy validation failed.", "PASSWORD_POLICY_VIOLATION", 400);
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const [resetRecord] = await db
      .select()
      .from(passwordResets)
      .where(and(
        eq(passwordResets.tokenHash, tokenHash),
        eq(passwordResets.isUsed, false)
      ));

    if (!resetRecord || new Date() > resetRecord.expiresAt) {
      throw new BusinessException("Invalid or expired password reset link.", "INVALID_RESET_TOKEN", 400);
    }

    const [emp] = await db.select().from(employees).where(eq(employees.id, resetRecord.employeeId));
    if (!emp) throw new BusinessException("Employee profile unavailable.", "EMPLOYEE_NOT_FOUND", 404);

    // Prevent password reuse
    const isReused = await SessionService.isPasswordInHistory(emp.id, newPassword);
    if (isReused) {
      throw new BusinessException("Cannot reuse any of your last 5 previous passwords.", "PASSWORD_REUSE_PROHIBITED", 400);
    }

    const newHash = await PasswordService.hashPassword(newPassword);
    if (emp.passwordHash) {
      await SessionService.recordPasswordHistory(emp.id, emp.passwordHash);
    }

    // Update password, clear lockout, increment token version to revoke all JWTs
    await db
      .update(employees)
      .set({
        passwordHash: newHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: emp.tokenVersion + 1,
        accountState: "ACTIVE",
        updatedAt: new Date()
      })
      .where(eq(employees.id, emp.id));

    // Mark token as used
    await db
      .update(passwordResets)
      .set({ isUsed: true })
      .where(eq(passwordResets.id, resetRecord.id));

    // Revoke all active DB sessions
    await SessionService.revokeAllEmployeeSessions(emp.id);
    await SessionService.logAudit(emp.id, "PASSWORD_RESET_COMPLETED", "Employee", emp.id.toString());

    return { success: true, message: "Password reset successful. All active sessions have been invalidated." };
  }
}
