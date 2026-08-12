import { Router } from "express";
import { SuperAdminController } from "../controllers/SuperAdminController";
import { AuthMiddleware } from "../middlewares/auth.middleware";

export class SuperAdminRoutes {
  public path = "/api/super-admin";
  public router = Router();
  private controller = new SuperAdminController();

  constructor() {
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // All Super Admin endpoints strictly require authenticated user + SuperAdmin role or admin.all permission
    this.router.use(AuthMiddleware.authenticate, AuthMiddleware.requireAdmin);

    // Telemetry & Health
    this.router.get(`${this.path}/telemetry`, this.controller.getTelemetry);
    this.router.get(`${this.path}/system-health`, this.controller.getSystemHealth);

    // Tenants Governance
    this.router.get(`${this.path}/tenants`, this.controller.getTenants);
    this.router.post(`${this.path}/tenants`, this.controller.createTenant);
    this.router.patch(`${this.path}/tenants/:tenantId/status`, this.controller.updateTenantStatus);

    // Users Access & Management
    this.router.get(`${this.path}/users`, this.controller.getUsers);
    this.router.patch(`${this.path}/users/:id/status`, this.controller.updateUserStatus);
    this.router.post(`${this.path}/users/:id/revoke-sessions`, this.controller.revokeUserSessions);

    // Roles & Permissions Catalog
    this.router.get(`${this.path}/roles`, this.controller.getRoles);
    this.router.post(`${this.path}/roles`, this.controller.createRole);
    this.router.put(`${this.path}/roles/:id/permissions`, this.controller.updateRolePermissions);
    this.router.get(`${this.path}/permissions`, this.controller.getPermissions);
    this.router.get(`${this.path}/rbac-matrix`, this.controller.getRbacMatrix);

    // Security & Sessions Management
    this.router.get(`${this.path}/sessions`, this.controller.getSessions);
    this.router.delete(`${this.path}/sessions/:sessionId`, this.controller.revokeSession);
    this.router.get(`${this.path}/security-events`, this.controller.getSecurityEvents);

    // Audit & Compliance
    this.router.get(`${this.path}/audit-logs`, this.controller.getAuditLogs);
  }
}
