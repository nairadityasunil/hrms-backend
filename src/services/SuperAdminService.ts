import { db } from "../db/index";
import { 
  employees, roles, permissions, rolePermissions, employeeRoles, 
  sessions, tenants, auditLogs, securityEvents, loginHistory 
} from "../db/schema";
import { eq, and, gt, like, or, count, sql, desc, inArray } from "drizzle-orm";
import { SessionService } from "./SessionService";
import { taskQueue } from "../workers/TaskQueue";
import { logger } from "../utils/logger";

export class SuperAdminService {
  /**
   * Calculates live enterprise telemetry directly from database entities.
   */
  public static async getTelemetry() {
    const [userStats] = await db
      .select({
        totalUsers: count(employees.id),
        activeUsers: count(sql`CASE WHEN ${employees.isActive} = true THEN 1 END`),
        inactiveUsers: count(sql`CASE WHEN ${employees.isActive} = false THEN 1 END`),
        lockedUsers: count(sql`CASE WHEN ${employees.lockedUntil} > NOW() OR ${employees.failedLoginAttempts} >= 5 THEN 1 END`)
      })
      .from(employees);

    const [tenantStats] = await db
      .select({
        totalTenants: count(tenants.id),
        activeTenants: count(sql`CASE WHEN ${tenants.status} = 'Active' THEN 1 END`)
      })
      .from(tenants);

    const [roleStats] = await db.select({ totalRoles: count(roles.id) }).from(roles);
    const [permStats] = await db.select({ totalPermissions: count(permissions.id) }).from(permissions);

    const [sessionStats] = await db
      .select({ activeSessions: count(sessions.id) })
      .from(sessions)
      .where(and(eq(sessions.isRevoked, false), gt(sessions.expiresAt, new Date())));

    const [secStats] = await db.select({ securityEventsCount: count(securityEvents.id) }).from(securityEvents);
    const [auditStats] = await db.select({ auditLogsCount: count(auditLogs.id) }).from(auditLogs);
    const [loginFailStats] = await db
      .select({ failedLoginsCount: count(loginHistory.id) })
      .from(loginHistory)
      .where(or(eq(loginHistory.status, "Failure"), eq(loginHistory.status, "Locked")));

    return {
      users: {
        totalUsers: Number(userStats?.totalUsers || 0),
        activeUsers: Number(userStats?.activeUsers || 0),
        inactiveUsers: Number(userStats?.inactiveUsers || 0),
        lockedUsers: Number(userStats?.lockedUsers || 0)
      },
      tenants: {
        totalTenants: Number(tenantStats?.totalTenants || 0),
        activeTenants: Number(tenantStats?.activeTenants || 0)
      },
      rbac: {
        totalRoles: Number(roleStats?.totalRoles || 0),
        totalPermissions: Number(permStats?.totalPermissions || 0)
      },
      security: {
        activeSessions: Number(sessionStats?.activeSessions || 0),
        securityEventsCount: Number(secStats?.securityEventsCount || 0),
        auditLogsCount: Number(auditStats?.auditLogsCount || 0),
        failedLoginsCount: Number(loginFailStats?.failedLoginsCount || 0)
      }
    };
  }

  /**
   * Fetches real tenant list.
   */
  public static async getTenants() {
    return await db.select().from(tenants).orderBy(desc(tenants.createdAt));
  }

  /**
   * Creates a new tenant.
   */
  public static async createTenant(
    id: string, 
    name: string, 
    domain?: string, 
    adminEmail?: string, 
    actorEmpId?: number, 
    ipAddress?: string
  ) {
    const cleanId = id.trim().toLowerCase().replace(/\s+/g, "_");
    const [existing] = await db.select().from(tenants).where(eq(tenants.id, cleanId));
    if (existing) {
      throw new Error(`Tenant with ID '${cleanId}' already exists.`);
    }

    const [newTenant] = await db.insert(tenants).values({
      id: cleanId,
      name,
      domain,
      adminEmail,
      status: "Active"
    }).returning();

    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_CREATE_TENANT", "Tenant", cleanId, ipAddress, { name, domain }),
      "audit_create_tenant"
    );

    return newTenant;
  }

  /**
   * Updates tenant status (Active / Inactive / Suspended).
   */
  public static async updateTenantStatus(
    tenantId: string, 
    status: string, 
    actorEmpId?: number, 
    ipAddress?: string
  ) {
    if (tenantId === "default_tenant" && status !== "Active") {
      throw new Error("Default platform tenant cannot be deactivated.");
    }

    const [updated] = await db
      .update(tenants)
      .set({ status, updatedAt: new Date() })
      .where(eq(tenants.id, tenantId))
      .returning();

    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_UPDATE_TENANT_STATUS", "Tenant", tenantId, ipAddress, { status }),
      "audit_update_tenant"
    );

    return updated;
  }

  /**
   * Fetches paginated user list with filters.
   */
  public static async getUsers(page = 1, limit = 20, search?: string, dept?: string, status?: string) {
    const offset = (page - 1) * limit;

    let query = db.select({
      id: employees.id,
      empId: employees.empId,
      tenantId: employees.tenantId,
      name: employees.name,
      email: employees.email,
      dept: employees.dept,
      designation: employees.designation,
      status: employees.status,
      isActive: employees.isActive,
      accountState: employees.accountState,
      failedLoginAttempts: employees.failedLoginAttempts,
      lockedUntil: employees.lockedUntil,
      lastLoginAt: employees.lastLoginAt,
      createdAt: employees.createdAt
    }).from(employees);

    const conditions = [];
    if (search) {
      conditions.push(or(
        like(employees.name, `%${search}%`),
        like(employees.empId, `%${search}%`),
        like(employees.email, `%${search}%`)
      ));
    }
    if (dept) {
      conditions.push(eq(employees.dept, dept));
    }
    if (status) {
      conditions.push(eq(employees.status, status));
    }

    const userList = await query
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(employees.createdAt));

    const [totalCount] = await db
      .select({ count: count(employees.id) })
      .from(employees)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return {
      users: userList,
      pagination: {
        page,
        limit,
        total: Number(totalCount?.count || 0),
        totalPages: Math.ceil(Number(totalCount?.count || 0) / limit)
      }
    };
  }

  /**
   * Updates user status, locks/unlocks account, or revokes token version.
   */
  public static async updateUserStatus(
    empIdInt: number, 
    updates: { isActive?: boolean; status?: string; accountState?: string; unlock?: boolean },
    actorEmpId?: number,
    ipAddress?: string
  ) {
    const [emp] = await db.select().from(employees).where(eq(employees.id, empIdInt));
    if (!emp) throw new Error("Employee not found.");

    if (emp.empId === "2026ADM0000" && updates.isActive === false) {
      throw new Error("Primary Super Admin account cannot be disabled.");
    }

    const payload: any = { updatedAt: new Date() };
    if (updates.isActive !== undefined) payload.isActive = updates.isActive;
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.accountState !== undefined) payload.accountState = updates.accountState;
    if (updates.unlock) {
      payload.failedLoginAttempts = 0;
      payload.lockedUntil = null;
    }

    const [updated] = await db.update(employees).set(payload).where(eq(employees.id, empIdInt)).returning();

    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_UPDATE_USER_STATUS", "Employee", empIdInt.toString(), ipAddress, updates),
      "audit_update_user_status"
    );

    return updated;
  }

  /**
   * Revokes all active sessions for a given user.
   */
  public static async revokeUserSessions(empIdInt: number, actorEmpId?: number, ipAddress?: string) {
    await SessionService.revokeAllEmployeeSessions(empIdInt);
    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_REVOKE_USER_SESSIONS", "Employee", empIdInt.toString(), ipAddress),
      "audit_revoke_user_sessions"
    );
    return { success: true, message: `All active sessions revoked for employee ID ${empIdInt}` };
  }

  /**
   * Fetches real dynamic role definitions with permission counts and assigned user counts.
   */
  public static async getRoles() {
    const allRoles = await db.select().from(roles).orderBy(roles.id);

    const rolesWithCounts = await Promise.all(
      allRoles.map(async (r) => {
        const [permCount] = await db
          .select({ count: count(rolePermissions.id) })
          .from(rolePermissions)
          .where(eq(rolePermissions.roleId, r.id));

        const [userCount] = await db
          .select({ count: count(employeeRoles.id) })
          .from(employeeRoles)
          .where(eq(employeeRoles.roleId, r.id));

        return {
          ...r,
          permissionCount: Number(permCount?.count || 0),
          userCount: Number(userCount?.count || 0)
        };
      })
    );

    return rolesWithCounts;
  }

  /**
   * Creates a new custom role.
   */
  public static async createRole(
    name: string, 
    description?: string, 
    tenantId = "default_tenant", 
    actorEmpId?: number, 
    ipAddress?: string
  ) {
    const [existing] = await db
      .select()
      .from(roles)
      .where(and(eq(roles.tenantId, tenantId), eq(roles.name, name)));

    if (existing) {
      throw new Error(`Role '${name}' already exists in tenant '${tenantId}'.`);
    }

    const [newRole] = await db
      .insert(roles)
      .values({
        tenantId,
        name,
        description,
        isSystem: false
      })
      .returning();

    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_CREATE_ROLE", "Role", newRole.id.toString(), ipAddress, { name, tenantId }),
      "audit_create_role"
    );

    return newRole;
  }

  /**
   * Updates permission assignments for a role.
   */
  public static async updateRolePermissions(
    roleId: number, 
    permissionCodes: string[], 
    actorEmpId?: number, 
    ipAddress?: string
  ) {
    const [targetRole] = await db.select().from(roles).where(eq(roles.id, roleId));
    if (!targetRole) throw new Error("Role not found.");

    // Prevent stripping admin.all from Super Admin
    if (targetRole.name === "Super Admin") {
      if (!permissionCodes.includes("admin.all")) {
        permissionCodes.push("admin.all");
      }
    }

    // Resolve permission IDs
    const permRecords = await db
      .select()
      .from(permissions)
      .where(inArray(permissions.code, permissionCodes));

    // Clear existing assignments
    await db.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));

    // Re-insert new assignments
    if (permRecords.length > 0) {
      await db.insert(rolePermissions).values(
        permRecords.map((p) => ({
          roleId,
          permissionId: p.id
        }))
      );
    }

    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_UPDATE_ROLE_PERMISSIONS", "Role", roleId.toString(), ipAddress, { permissionCodes }),
      "audit_update_role_perms"
    );

    return { success: true, roleId, assignedPermissions: permRecords.map(p => p.code) };
  }

  /**
   * Fetches full permissions catalog grouped by module.
   */
  public static async getPermissions() {
    return await db.select().from(permissions).orderBy(permissions.module, permissions.code);
  }

  /**
   * Generates dynamic real-time RBAC matrix (Permissions vs Roles) directly from DB.
   */
  public static async getRbacMatrix() {
    const allRoles = await db.select().from(roles).orderBy(roles.id);
    const allPermissions = await db.select().from(permissions).orderBy(permissions.module, permissions.code);
    const allAssignments = await db.select().from(rolePermissions);

    const assignmentMap: Record<string, boolean> = {};
    allAssignments.forEach((a) => {
      assignmentMap[`${a.roleId}_${a.permissionId}`] = true;
    });

    const matrix = allPermissions.map((perm) => {
      const roleMap: Record<number, boolean> = {};
      allRoles.forEach((r) => {
        // Super Admin role automatically possesses all permissions
        if (r.name === "Super Admin") {
          roleMap[r.id] = true;
        } else {
          roleMap[r.id] = Boolean(assignmentMap[`${r.id}_${perm.id}`]);
        }
      });

      return {
        permissionId: perm.id,
        code: perm.code,
        module: perm.module,
        description: perm.description,
        roles: roleMap
      };
    });

    return {
      roles: allRoles.map(r => ({ id: r.id, name: r.name, isSystem: r.isSystem })),
      matrix
    };
  }

  /**
   * Fetches active JWT sessions.
   */
  public static async getSessions(limit = 50) {
    const activeSessions = await db
      .select({
        id: sessions.id,
        employeeId: sessions.employeeId,
        tenantId: sessions.tenantId,
        deviceName: sessions.deviceName,
        ipAddress: sessions.ipAddress,
        userAgent: sessions.userAgent,
        isRevoked: sessions.isRevoked,
        expiresAt: sessions.expiresAt,
        lastActiveAt: sessions.lastActiveAt,
        createdAt: sessions.createdAt,
        employeeName: employees.name,
        employeeEmpId: employees.empId
      })
      .from(sessions)
      .leftJoin(employees, eq(sessions.employeeId, employees.id))
      .orderBy(desc(sessions.lastActiveAt))
      .limit(limit);

    return activeSessions;
  }

  /**
   * Revokes a single specific active session.
   */
  public static async revokeSession(sessionId: string, actorEmpId?: number, ipAddress?: string) {
    await SessionService.revokeSession(sessionId);
    taskQueue.enqueue(
      () => SessionService.logAudit(actorEmpId || null, "SUPERADMIN_REVOKE_SESSION", "Session", sessionId, ipAddress),
      "audit_revoke_session"
    );
    return { success: true, message: `Session '${sessionId}' revoked successfully.` };
  }

  /**
   * Fetches security events stream.
   */
  public static async getSecurityEvents(limit = 50) {
    return await db
      .select({
        id: securityEvents.id,
        employeeId: securityEvents.employeeId,
        eventType: securityEvents.eventType,
        severity: securityEvents.severity,
        ipAddress: securityEvents.ipAddress,
        userAgent: securityEvents.userAgent,
        details: securityEvents.details,
        createdAt: securityEvents.createdAt,
        employeeName: employees.name,
        employeeEmpId: employees.empId
      })
      .from(securityEvents)
      .leftJoin(employees, eq(securityEvents.employeeId, employees.id))
      .orderBy(desc(securityEvents.createdAt))
      .limit(limit);
  }

  /**
   * Fetches append-only audit log stream.
   */
  public static async getAuditLogs(page = 1, limit = 50, action?: string, resource?: string) {
    const offset = (page - 1) * limit;
    const conditions = [];
    if (action) conditions.push(eq(auditLogs.action, action));
    if (resource) conditions.push(eq(auditLogs.resource, resource));

    const logs = await db
      .select({
        id: auditLogs.id,
        employeeId: auditLogs.employeeId,
        action: auditLogs.action,
        resource: auditLogs.resource,
        resourceId: auditLogs.resourceId,
        ipAddress: auditLogs.ipAddress,
        details: auditLogs.details,
        createdAt: auditLogs.createdAt,
        actorName: employees.name,
        actorEmpId: employees.empId
      })
      .from(auditLogs)
      .leftJoin(employees, eq(auditLogs.employeeId, employees.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(auditLogs.createdAt));

    const [totalCount] = await db
      .select({ count: count(auditLogs.id) })
      .from(auditLogs)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return {
      logs,
      pagination: {
        page,
        limit,
        total: Number(totalCount?.count || 0),
        totalPages: Math.ceil(Number(totalCount?.count || 0) / limit)
      }
    };
  }

  /**
   * Computes backend system health & telemetry diagnostics.
   */
  public static async getSystemHealth() {
    const dbPingStart = Date.now();
    await db.execute(sql`SELECT 1`);
    const dbLatencyMs = Date.now() - dbPingStart;

    const memory = process.memoryUsage();

    return {
      status: "HEALTHY",
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      components: {
        database: {
          status: "ONLINE",
          latencyMs: dbLatencyMs,
          engine: "PostgreSQL"
        },
        websockets: {
          status: "ACTIVE",
          handshakeAuth: "ENFORCED"
        },
        aiService: {
          status: "READY",
          provider: "OpenAI/DeepSeek Integration"
        },
        systemMemory: {
          rssMb: Math.round(memory.rss / (1024 * 1024)),
          heapTotalMb: Math.round(memory.heapTotal / (1024 * 1024)),
          heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024))
        }
      }
    };
  }
}
