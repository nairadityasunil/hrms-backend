import { Request, Response, NextFunction } from "express";
import { AuthenticatedRequest } from "./auth.middleware";
import { PolicyEngine } from "../services/PolicyEngine";
import { logger } from "../utils/logger";

export interface IPolicyOptions {
  action: string;
  resourceType: string;
  getResourceId?: (req: Request) => string | number;
}

export const authorize = (action: string, resourceType: string) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: "Authentication required." });
    }

    const decision = PolicyEngine.evaluate({
      user: req.user,
      action,
      resourceType,
      resource: (req as any).targetResource || req.params
    });

    if (!decision.allowed) {
      logger.warn(`⛔ Access Denied: User ${req.user.email} (EmpID: ${req.user.empId}) attempted [${action}] on [${resourceType}]. Reason: ${decision.reason}`);
      return res.status(403).json({
        success: false,
        error: `Forbidden: ${decision.reason || "You do not have permission to perform this action."}`
      });
    }

    (req as any).authScope = decision.scope;
    next();
  };
};
