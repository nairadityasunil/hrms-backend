import { IJwtPayload } from "../utils/TokenService";
import { logger } from "../utils/logger";

export type ScopeType = "SELF" | "TEAM" | "DEPARTMENT" | "ORGANIZATION" | "ASSIGNED";

export interface IAuthorizationContext {
  user: IJwtPayload;
  action: string;
  resourceType: string;
  resource?: any;
  requestedFields?: string[];
}

export interface IAuthorizationDecision {
  allowed: boolean;
  reason?: string;
  scope?: ScopeType;
  maskedFields?: string[];
}

export class PolicyEngine {

  /**
   * Evaluates if a request is authorized based on User Roles, Permissions, Scope, Ownership, & Conditions.
   */
  public static evaluate(ctx: IAuthorizationContext): IAuthorizationDecision {
    const { user, action, resourceType, resource } = ctx;

    if (!user) {
      return { allowed: false, reason: "Unauthenticated request" };
    }

    // 1. Super Admin bypass check (Maintains full business authority while logging evaluation)
    const isSuperAdmin = user.roles.includes("Super Admin") || user.roles.includes("SuperAdmin") || user.permissions.includes("admin.all");
    if (isSuperAdmin) {
      return { allowed: true, scope: "ORGANIZATION" };
    }

    // 2. Base Permission Code Check
    const hasBasePermission = user.permissions.includes(action) || user.permissions.includes(`${resourceType.toLowerCase()}.manage`);
    if (!hasBasePermission) {
      return { 
        allowed: false, 
        reason: `User ${user.email} (EmpID: ${user.empId}) missing required permission [${action}]` 
      };
    }

    // 3. Candidate Isolation Rule
    if (user.roles.includes("Candidate")) {
      if (resourceType !== "Candidate" && resourceType !== "Notification" && resourceType !== "Self") {
        return { allowed: false, reason: "Candidate accounts are isolated from internal enterprise resources" };
      }
      if (resource && resource.email && resource.email.toLowerCase() !== user.email.toLowerCase()) {
        return { allowed: false, reason: "Candidates can only access their own application resources" };
      }
      return { allowed: true, scope: "SELF" };
    }

    // 4. Interviewer Isolation Rule
    if (user.roles.includes("Interviewer")) {
      if (resourceType === "Candidate") {
        if (resource && resource.assignedInterviewerId && resource.assignedInterviewerId !== parseInt(user.sub, 10)) {
          return { allowed: false, reason: "Interviewers can only view candidates assigned to them" };
        }
        return { allowed: true, scope: "ASSIGNED" };
      }
    }

    // 5. Ownership & Scope Evaluation (SELF / TEAM / DEPARTMENT / ORGANIZATION)
    const userIdInt = parseInt(user.sub, 10);

    // Self ownership rule
    if (resource && (resource.empId === userIdInt || resource.id === userIdInt || resource.employeeId === userIdInt)) {
      return { allowed: true, scope: "SELF" };
    }

    // Manager / Team Scope Check
    if (user.roles.includes("Manager")) {
      if (resource && resource.managerId === userIdInt) {
        return { allowed: true, scope: "TEAM" };
      }
    }

    // Department Scope Check
    if (user.roles.includes("HR Executive") || user.roles.includes("HRExecutive") || user.roles.includes("Department Head")) {
      if (resource && resource.dept && resource.dept === (user as any).dept) {
        return { allowed: true, scope: "DEPARTMENT" };
      }
    }

    // Listing / Collection view check: If no specific resource target is passed or user is querying read listing
    const isListOrCreate = !resource || Object.keys(resource).length === 0 || action.endsWith(".create") || action.endsWith(".apply") || action.endsWith(".read");
    if (isListOrCreate) {
      return { allowed: true, scope: "ORGANIZATION" };
    }

    return { allowed: false, reason: "No matching resource ownership, tenant, or scope rule allowed this operation" };
  }

  /**
   * Evaluates Field-Level Sensitivity Masking for employee DTO serialization.
   */
  public static getFieldMasks(user: IJwtPayload, targetEmployeeId?: number): { maskSalary: boolean; maskBank: boolean; maskDocuments: boolean } {
    const isSuperAdmin = user.roles.includes("Super Admin") || user.roles.includes("SuperAdmin") || user.permissions.includes("admin.all");
    const isFinance = user.roles.includes("Finance Admin") || user.roles.includes("Payroll Admin") || user.permissions.includes("employee.salary.read");
    const isHRLeader = user.roles.includes("HR Administrator") || user.roles.includes("HRAdmin");
    const isSelf = targetEmployeeId ? parseInt(user.sub, 10) === targetEmployeeId : false;

    if (isSuperAdmin || isFinance || isHRLeader || isSelf) {
      return { maskSalary: false, maskBank: false, maskDocuments: false };
    }

    // Default masking for standard staff / HR Executives / Managers viewing non-self profiles
    return {
      maskSalary: true,
      maskBank: true,
      maskDocuments: false
    };
  }
}
