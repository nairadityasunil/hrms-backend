import { Request, Response, NextFunction } from "express";
import { TokenService, IJwtPayload } from "../utils/TokenService";
import { db } from "../db/index";
import { employees, sessions } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "../utils/logger";
import { AuthContext, buildAuthContext } from "../security/AuthContext";
import { RbacService } from "../services/RbacService";

export interface AuthenticatedRequest extends Request {
  user?: IJwtPayload;
  auth?: AuthContext;
}

export class AuthMiddleware {
  /**
   * Verifies incoming JWT access token from Authorization header (Bearer) or HttpOnly cookie.
   * Validates token version and session state against PostgreSQL.
   */
  public static authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      let token: string | undefined;

      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      } else if (req.cookies && req.cookies.accessToken) {
        token = req.cookies.accessToken;
      }

      if (!token) {
        return res.status(401).json({
          success: false,
          error: "Authentication required. Missing Bearer token or access cookie."
        });
      }

      let decoded: IJwtPayload;
      try {
        decoded = TokenService.verifyAccessToken(token);
      } catch (err: any) {
        logger.warn(`Auth Middleware: JWT Verification Failed - ${err.message} [URL: ${req.method} ${req.originalUrl}]`);
        return res.status(401).json({
          success: false,
          error: "Invalid or expired access token."
        });
      }

      const empIdInt = parseInt(decoded.sub, 10);
      if (isNaN(empIdInt)) {
        return res.status(401).json({ success: false, error: "Invalid identity claim." });
      }

      // Check Employee status directly (Zero-join check)
      const [emp] = await db.select().from(employees).where(eq(employees.id, empIdInt));
      if (!emp || !emp.isActive || emp.status === "Archived" || emp.status === "Terminated") {
        return res.status(401).json({
          success: false,
          error: "Employee profile is inactive or archived."
        });
      }

      // Instant Token Version Revocation check
      if (emp.tokenVersion !== decoded.tokenVersion) {
        return res.status(401).json({
          success: false,
          error: "Token has been revoked due to security settings change or password update."
        });
      }

      // DB Session active validation
      const [session] = await db
        .select()
        .from(sessions)
        .where(and(eq(sessions.id, decoded.sessionId), eq(sessions.isRevoked, false)));

      if (!session || new Date() > session.expiresAt || session.employeeId !== emp.id || session.tenantId !== emp.tenantId) {
        return res.status(401).json({
          success: false,
          error: "Session has expired or been terminated."
        });
      }

      let roles = decoded.roles || [];
      let permissions = decoded.permissions || [];
      try {
        const dbRbac = await RbacService.getEmployeeRolesAndPermissions(emp.id);
        if (dbRbac && (dbRbac.roles.length > 0 || dbRbac.permissions.length > 0)) {
          roles = dbRbac.roles;
          permissions = dbRbac.permissions;
        }
      } catch (rbacErr) {
        logger.warn(`RbacService lookup fallback for employee ${emp.id}: ${rbacErr}`);
      }

      decoded = {
        ...decoded,
        tenantId: emp.tenantId,
        empId: emp.empId,
        email: emp.email,
        tokenVersion: emp.tokenVersion,
        roles,
        permissions
      };

      req.user = decoded;
      req.auth = buildAuthContext(decoded);
      next();
    } catch (error: any) {
      logger.error(`Error in AuthMiddleware.authenticate: ${error.message}`);
      return res.status(500).json({ success: false, error: "Internal Authentication Error" });
    }
  };

  /**
   * Enforces granular permission code(s).
   */
  public static requirePermission = (...requiredPermissions: string[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({ success: false, error: "Unauthorized access." });
      }

      // Super Admin bypass
      if (req.user.roles.includes("Super Admin") || req.user.permissions.includes("admin.all")) {
        return next();
      }

      const hasPermission = requiredPermissions.every(perm => req.user?.permissions.includes(perm));
      if (!hasPermission) {
        logger.warn(`Permission Denied: Employee ${req.user.email} (EmpID: ${req.user.empId}) lacks permission [${requiredPermissions.join(", ")}]`);
        return res.status(403).json({
          success: false,
          error: `Forbidden. Missing required permission: ${requiredPermissions.join(", ")}`
        });
      }

      next();
    };
  };

  public static requireAnyPermission = (...requiredPermissions: string[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.user) {
        return res.status(401).json({ success: false, error: "Unauthorized access." });
      }

      if (req.user.permissions.includes("admin.all")) {
        return next();
      }

      const hasPermission = requiredPermissions.some(perm => req.user?.permissions.includes(perm));
      if (!hasPermission) {
        logger.warn(`Permission Denied: Employee ${req.user.email} lacks any of [${requiredPermissions.join(", ")}]`);
        return res.status(403).json({
          success: false,
          error: `Forbidden. Missing required permission: ${requiredPermissions.join(" or ")}`
        });
      }

      next();
    };
  };

  /**
   * Enforces Admin role requirement.
   */
  public static requireAdmin = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: "Unauthorized access." });
    }

    const isAdmin = req.user.roles.includes("Admin") || req.user.roles.includes("Super Admin");
    if (!isAdmin) {
      return res.status(403).json({ success: false, error: "Forbidden. Administrative access required." });
    }

    next();
  };
}
