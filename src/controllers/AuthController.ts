import { Request, Response } from "express";
import { db } from "../db/index";
import { employees } from "../db/schema";
import { eq } from "drizzle-orm";
import { AuthService } from "../services/AuthService";
import { SessionService } from "../services/SessionService";
import { InvitationService } from "../services/InvitationService";
import { MfaService } from "../services/MfaService";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthSerializer } from "../serializers/auth.serializer";
import { AuthenticationException } from "../errors/exceptions";

export class AuthController {
  /**
   * POST /api/auth/login
   */
  public login = catchAsync(async (req: Request, res: Response) => {
    const identifier = req.body.empId || req.body.email || req.body.identifier;
    const { password, mfaCode } = req.body;
    const ipAddress = (req.headers["x-forwarded-for"] as string) || req.ip;
    const userAgent = req.headers["user-agent"];
    const deviceName = (req.body.deviceName as string) || "Web Browser";

    const result = await AuthService.login(identifier, password, ipAddress, userAgent, deviceName, mfaCode);

    res.cookie("accessToken", result.tokens.accessToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 15 * 60 * 1000 // 15 Minutes
    });

    res.cookie("refreshToken", result.tokens.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 Days
    });

    res.cookie("sessionId", result.tokens.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 Days
    });

    const serializedData = AuthSerializer.serializeLoginResult(result);
    return ApiResponse.success(res, serializedData, "Authentication successful", "AUTH_SUCCESS");
  });

  /**
   * POST /api/auth/refresh
   */
  public refresh = catchAsync(async (req: Request, res: Response) => {
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
    const sessionId = req.cookies.sessionId || req.body.sessionId;

    if (!refreshToken || !sessionId) {
      throw new AuthenticationException(undefined, "Refresh token and sessionId are required.");
    }

    const ipAddress = (req.headers["x-forwarded-for"] as string) || req.ip;
    const userAgent = req.headers["user-agent"];

    const result = await AuthService.refreshToken(sessionId, refreshToken, ipAddress, userAgent);

    res.cookie("refreshToken", result.refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 Days
    });

    res.cookie("sessionId", result.sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 30 * 24 * 60 * 60 * 1000 // 30 Days
    });


    return ApiResponse.success(res, {
      accessToken: result.accessToken,
      sessionId: result.sessionId
    }, "Token refreshed successfully", "TOKEN_REFRESHED");
  });

  /**
   * POST /api/auth/logout
   */
  public logout = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const sessionId = req.user?.sessionId || req.cookies.sessionId || req.body.sessionId;
    if (sessionId) {
      await SessionService.revokeSession(sessionId);
      if (req.user) {
        const empIdInt = parseInt(req.user.sub, 10);
        await SessionService.logAudit(empIdInt, "EMPLOYEE_LOGOUT", "Session", sessionId, req.ip);
      }
    }

    res.clearCookie("refreshToken");
    res.clearCookie("sessionId");
    res.clearCookie("accessToken");

    return ApiResponse.success(res, null, "Logged out successfully", "LOGOUT_SUCCESS");
  });

  /**
   * POST /api/auth/logout-all
   */
  public logoutAll = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AuthenticationException();

    const empIdInt = parseInt(req.user.sub, 10);
    await SessionService.revokeAllEmployeeSessions(empIdInt);
    await SessionService.logAudit(empIdInt, "LOGOUT_ALL_DEVICES", "Employee", empIdInt.toString(), req.ip);

    res.clearCookie("refreshToken");
    res.clearCookie("sessionId");

    return ApiResponse.success(res, null, "All employee active sessions revoked successfully.", "LOGOUT_ALL_SUCCESS");
  });

  /**
   * GET /api/auth/me
   */
  public me = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AuthenticationException();
    const empIdInt = parseInt(req.user.sub, 10);
    
    let emp: any = null;
    try {
      const [record] = await db.select().from(employees).where(eq(employees.id, empIdInt));
      emp = record;
    } catch {
      // Fallback if DB lookup fails
    }

    const roles = req.user.roles || [];
    const permissions = req.user.permissions || [];

    const userPayload = {
      id: emp ? emp.id : (isNaN(empIdInt) ? req.user.sub : empIdInt),
      sub: req.user.sub,
      empId: emp ? emp.empId : req.user.empId,
      name: emp ? emp.name : "Authenticated User",
      firstName: emp ? emp.firstName : (emp?.name ? emp.name.split(" ")[0] : "Authenticated"),
      lastName: emp ? emp.lastName : (emp?.name ? emp.name.split(" ")[1] || "" : "User"),
      email: emp ? emp.email : req.user.email,
      dept: emp ? emp.dept : "Engineering",
      designation: emp ? emp.designation : (roles[0] || "Employee"),
      tenantId: emp ? emp.tenantId : req.user.tenantId,
      roles,
      permissions
    };

    return ApiResponse.success(res, userPayload, "Current session identity fetched", "PROFILE_FETCHED");
  });

  /**
   * POST /api/auth/change-password
   */
  public changePassword = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AuthenticationException();
    const { oldPassword, newPassword } = req.body;

    const empIdInt = parseInt(req.user.sub, 10);
    const result = await AuthService.changePassword(empIdInt, oldPassword, newPassword, req.ip);
    return ApiResponse.success(res, null, result.message, "PASSWORD_CHANGED");
  });

  /**
   * GET /api/auth/sessions
   */
  public getSessions = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AuthenticationException();
    const empIdInt = parseInt(req.user.sub, 10);
    const activeSessions = await SessionService.getEmployeeActiveSessions(empIdInt);
    return ApiResponse.success(res, activeSessions, "Active sessions fetched", "SESSIONS_FETCHED");
  });

  /**
   * POST /api/auth/forgot-password
   */
  public forgotPassword = catchAsync(async (req: Request, res: Response) => {
    const { email } = req.body;
    if (!email) throw new Error("Email address is required.");

    const result = await InvitationService.requestPasswordReset(email);
    return ApiResponse.success(res, result, result.message, "FORGOT_PASSWORD_DISPATCHED");
  });

  /**
   * POST /api/auth/reset-password
   */
  public resetPassword = catchAsync(async (req: Request, res: Response) => {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) throw new Error("Token and new password are required.");

    const result = await InvitationService.resetPassword(token, newPassword);
    return ApiResponse.success(res, null, result.message, "RESET_PASSWORD_SUCCESS");
  });

  /**
   * POST /api/auth/invitations/create
   */
  public createInvitation = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const { email, roleName } = req.body;
    if (!email) throw new Error("Email address is required for invitation.");

    const invitedBy = req.user ? parseInt(req.user.sub, 10) : undefined;
    const result = await InvitationService.createInvitation(email, roleName, invitedBy);
    return ApiResponse.success(res, result, "Invitation link generated successfully", "INVITATION_CREATED");
  });

  /**
   * POST /api/auth/invitations/accept
   */
  public acceptInvitation = catchAsync(async (req: Request, res: Response) => {
    const { token, password, name, empId } = req.body;
    if (!token || !password || !name) throw new Error("Token, name, and password are required.");

    const result = await InvitationService.acceptInvitation(token, password, name, empId);
    return ApiResponse.success(res, result.employee, result.message, "INVITATION_ACCEPTED");
  });

  /**
   * POST /api/auth/mfa/setup
   */
  public setupMfa = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AuthenticationException();
    const empIdInt = parseInt(req.user.sub, 10);

    const result = await MfaService.setupMfa(empIdInt);
    return ApiResponse.success(res, result, "MFA setup initialized successfully", "MFA_SETUP_SUCCESS");
  });

  /**
   * POST /api/auth/mfa/verify
   */
  public verifyMfa = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.user) throw new AuthenticationException();
    const { token } = req.body;
    if (!token) throw new Error("6-digit TOTP code is required.");

    const empIdInt = parseInt(req.user.sub, 10);
    const result = await MfaService.verifyAndEnableMfa(empIdInt, token);
    return ApiResponse.success(res, result, "MFA enabled successfully", "MFA_ENABLED");
  });
}
