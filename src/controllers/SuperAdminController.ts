import { Response } from "express";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { SuperAdminService } from "../services/SuperAdminService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";

export class SuperAdminController {
  public getTelemetry = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const telemetry = await SuperAdminService.getTelemetry();
    return ApiResponse.success(res, telemetry, "Live platform telemetry fetched", "TELEMETRY_FETCHED");
  });

  public getTenants = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const tenantsList = await SuperAdminService.getTenants();
    return ApiResponse.success(res, tenantsList, "Tenants list fetched", "TENANTS_FETCHED");
  });

  public createTenant = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const { id, name, domain, adminEmail } = req.body;
    if (!id || !name) throw new Error("Tenant ID and Name are required.");

    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;
    const newTenant = await SuperAdminService.createTenant(id, name, domain, adminEmail, actorEmpId, req.ip);
    return ApiResponse.success(res, newTenant, "Tenant created successfully", "TENANT_CREATED");
  });

  public updateTenantStatus = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const { tenantId } = req.params;
    const { status } = req.body;
    if (!status) throw new Error("Status is required.");

    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;
    const updated = await SuperAdminService.updateTenantStatus(tenantId, status, actorEmpId, req.ip);
    return ApiResponse.success(res, updated, "Tenant status updated successfully", "TENANT_UPDATED");
  });

  public getUsers = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 20;
    const search = req.query.search as string;
    const dept = req.query.dept as string;
    const status = req.query.status as string;

    const result = await SuperAdminService.getUsers(page, limit, search, dept, status);
    return ApiResponse.success(res, result, "Paginated users fetched", "USERS_FETCHED");
  });

  public updateUserStatus = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const empIdInt = parseInt(req.params.id, 10);
    const { isActive, status, accountState, unlock } = req.body;

    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;
    const updated = await SuperAdminService.updateUserStatus(empIdInt, { isActive, status, accountState, unlock }, actorEmpId, req.ip);
    return ApiResponse.success(res, updated, "User status updated successfully", "USER_UPDATED");
  });

  public revokeUserSessions = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const empIdInt = parseInt(req.params.id, 10);
    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;

    const result = await SuperAdminService.revokeUserSessions(empIdInt, actorEmpId, req.ip);
    return ApiResponse.success(res, result, result.message, "USER_SESSIONS_REVOKED");
  });

  public getRoles = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const rolesList = await SuperAdminService.getRoles();
    return ApiResponse.success(res, rolesList, "Roles list fetched", "ROLES_FETCHED");
  });

  public createRole = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const { name, description, tenantId } = req.body;
    if (!name) throw new Error("Role name is required.");

    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;
    const newRole = await SuperAdminService.createRole(name, description, tenantId, actorEmpId, req.ip);
    return ApiResponse.success(res, newRole, "Role created successfully", "ROLE_CREATED");
  });

  public updateRolePermissions = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const roleId = parseInt(req.params.id, 10);
    const { permissionCodes } = req.body;
    if (!Array.isArray(permissionCodes)) throw new Error("permissionCodes must be an array.");

    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;
    const result = await SuperAdminService.updateRolePermissions(roleId, permissionCodes, actorEmpId, req.ip);
    return ApiResponse.success(res, result, "Role permissions updated successfully", "ROLE_PERMISSIONS_UPDATED");
  });

  public getPermissions = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const perms = await SuperAdminService.getPermissions();
    return ApiResponse.success(res, perms, "Permissions list fetched", "PERMISSIONS_FETCHED");
  });

  public getRbacMatrix = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const matrix = await SuperAdminService.getRbacMatrix();
    return ApiResponse.success(res, matrix, "Dynamic RBAC matrix fetched", "RBAC_MATRIX_FETCHED");
  });

  public getSessions = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const sessionsList = await SuperAdminService.getSessions();
    return ApiResponse.success(res, sessionsList, "Active sessions fetched", "SESSIONS_FETCHED");
  });

  public revokeSession = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const { sessionId } = req.params;
    const actorEmpId = req.user ? parseInt(req.user.sub, 10) : undefined;

    const result = await SuperAdminService.revokeSession(sessionId, actorEmpId, req.ip);
    return ApiResponse.success(res, result, result.message, "SESSION_REVOKED");
  });

  public getSecurityEvents = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const events = await SuperAdminService.getSecurityEvents();
    return ApiResponse.success(res, events, "Security events fetched", "SECURITY_EVENTS_FETCHED");
  });

  public getAuditLogs = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const page = parseInt(req.query.page as string, 10) || 1;
    const limit = parseInt(req.query.limit as string, 10) || 50;
    const action = req.query.action as string;
    const resource = req.query.resource as string;

    const logs = await SuperAdminService.getAuditLogs(page, limit, action, resource);
    return ApiResponse.success(res, logs, "Audit logs fetched", "AUDIT_LOGS_FETCHED");
  });

  public getSystemHealth = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    const health = await SuperAdminService.getSystemHealth();
    return ApiResponse.success(res, health, "System health fetched", "HEALTH_FETCHED");
  });
}
