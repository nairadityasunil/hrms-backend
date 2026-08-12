import { AuthContext } from "./AuthContext";
import { AuthorizationException } from "../errors/exceptions";

export type Scope = "self" | "team" | "org" | "assigned";

export interface AuthorizeInput {
  actor?: AuthContext;
  action: string;
  resourceType: string;
  resource?: Record<string, any> | null;
  allowedScopes?: Scope[];
  ownerEmployeeId?: number | null;
  managerEmployeeId?: number | null;
  tenantId?: string | null;
  preventSelfApproval?: boolean;
}

export class AuthorizationService {
  public static hasAnyPermission(actor: AuthContext, permissions: string[]): boolean {
    if (actor.permissions.includes("admin.all")) return true;
    return permissions.some(permission => actor.permissions.includes(permission));
  }

  public static requireAnyPermission(actor: AuthContext, permissions: string[]): void {
    if (!this.hasAnyPermission(actor, permissions)) {
      throw new AuthorizationException(undefined, `Forbidden. Missing required permission: ${permissions.join(" or ")}`);
    }
  }

  public static authorize(input: AuthorizeInput): void {
    const actor = input.actor;
    if (!actor) {
      throw new AuthorizationException(undefined, "Authentication context is required.");
    }

    const resource = input.resource;
    const tenantId = input.tenantId ?? resource?.tenantId;

    if (tenantId && tenantId !== actor.tenantId) {
      throw new AuthorizationException(undefined, `${input.resourceType} is outside the authenticated tenant.`);
    }

    this.requireAnyPermission(actor, [input.action]);

    if (!input.allowedScopes || input.allowedScopes.length === 0) {
      return;
    }

    if (input.preventSelfApproval && input.ownerEmployeeId === actor.employeeId) {
      throw new AuthorizationException(undefined, "Self-approval is not permitted.");
    }

    if (input.allowedScopes.includes("org") && this.hasAnyPermission(actor, [`${input.resourceType}.org.read`, `${input.resourceType}.org.update`, `${input.resourceType}.org.manage`, input.action, "admin.all"])) {
      return;
    }

    if (input.allowedScopes.includes("team") && input.managerEmployeeId === actor.employeeId) {
      return;
    }

    if (input.allowedScopes.includes("self") && input.ownerEmployeeId === actor.employeeId) {
      return;
    }

    throw new AuthorizationException(undefined, "Forbidden by resource ownership or scope policy.");
  }

  public static canUseOrgScope(actor: AuthContext, module: string): boolean {
    return this.hasAnyPermission(actor, [
      "admin.all",
      `${module}.org.read`,
      `${module}.org.manage`,
      `${module}.manage`,
      `${module}.approve`
    ]);
  }
}
