import { db, DatabaseService } from "../db/index";
import { 
  roles, permissions, rolePermissions, employees, employeeRoles 
} from "../db/schema";
import { eq, inArray } from "drizzle-orm";
import { PasswordService } from "../utils/PasswordService";
import { logger } from "../utils/logger";
import { cacheService } from "../cache/CacheService";


export class RbacService {
  /**
   * Seeds system default roles and permissions, initializing employee passwords and role mappings.
   */
  public static async seedRbac(): Promise<void> {
    try {
      logger.info("🔐 Starting Enterprise RBAC Roles & Permissions Seeding...");
      await DatabaseService.getInstance().syncSchema();

      // 1. Define Granular Permissions
      const defaultPermissions = [
        { code: "employee.read", module: "Employee", description: "View basic employee profiles" },
        { code: "employee.create", module: "Employee", description: "Create new employee profile" },
        { code: "employee.update", module: "Employee", description: "Update employee details" },
        { code: "employee.delete", module: "Employee", description: "Delete employee" },
        { code: "employee.archive", module: "Employee", description: "Archive employee record" },
        { code: "employee.restore", module: "Employee", description: "Restore archived employee" },
        { code: "employee.terminate", module: "Employee", description: "Terminate employee employment" },
        { code: "employee.personal.read", module: "Employee", description: "Read personal contact & emergency info" },
        { code: "employee.bank.read", module: "Employee", description: "Read employee bank parameters" },
        { code: "employee.bank.update", module: "Employee", description: "Update bank account details" },
        { code: "employee.salary.read", module: "Employee", description: "Read compensation and salary details" },
        { code: "employee.salary.update", module: "Employee", description: "Update compensation and salary details" },
        { code: "employee.export", module: "Employee", description: "Export employee catalog" },
        { code: "employee.bulk_update", module: "Employee", description: "Perform bulk employee updates" },

        { code: "attendance.read", module: "Attendance", description: "View attendance logs" },
        { code: "attendance.update", module: "Attendance", description: "Check in / Check out / Update attendance" },
        { code: "attendance.approve", module: "Attendance", description: "Approve punch regularizations" },
        { code: "attendance.export", module: "Attendance", description: "Export attendance reports" },

        { code: "leave.read", module: "Leave", description: "View leave requests" },
        { code: "leave.apply", module: "Leave", description: "Apply for leave" },
        { code: "leave.approve", module: "Leave", description: "Approve or reject leave requests" },

        { code: "inventory.read", module: "Inventory", description: "View inventory assets & tickets" },
        { code: "inventory.manage", module: "Inventory", description: "Assign assets & create/resolve tickets" },

        { code: "ats.read", module: "ATS", description: "View candidates & job requisitions" },
        { code: "ats.manage", module: "ATS", description: "Create/Update candidate pipelines & job postings" },
        { code: "candidate.assigned.read", module: "ATS", description: "Read assigned candidates for evaluation" },
        { code: "candidate.evaluate", module: "ATS", description: "Submit candidate scorecards" },
        { code: "candidate.export", module: "ATS", description: "Export candidate resumes/data" },

        { code: "expense.read", module: "Expense", description: "View expense claims" },
        { code: "expense.create", module: "Expense", description: "Submit expense claim" },
        { code: "expense.approve", module: "Expense", description: "Approve/Reject expense claims" },
        { code: "expense.export", module: "Expense", description: "Export expense claims ledger" },

        { code: "chat.access", module: "Chat", description: "Access real-time chat" },
        { code: "notification.read", module: "Notification", description: "View & dismiss notifications" },

        { code: "rbac.manage", module: "System", description: "Manage roles and permission matrix" },
        { code: "security.audit", module: "System", description: "View security audit logs & session logs" },
        { code: "breakglass.access", module: "System", description: "Emergency break-glass privileged access" },
        { code: "admin.all", module: "System", description: "Full system administration access" }
      ];

      // 1. Bulk insert Granular Permissions (filtering existing)
      const existingPerms = await db.select().from(permissions);
      const existingCodes = new Set(existingPerms.map(p => p.code));
      const newPermissions = defaultPermissions.filter(p => !existingCodes.has(p.code));

      if (newPermissions.length > 0) {
        await db.insert(permissions).values(newPermissions).onConflictDoNothing({ target: permissions.code });
      }

      // 2. Bulk insert System Roles (filtering existing)
      const defaultRoles = [
        { name: "Super Admin", description: "Full unhindered system control", isSystem: true, tenantId: "default_tenant" },
        { name: "HR Administrator", description: "HR leadership & workforce management", isSystem: true, tenantId: "default_tenant" },
        { name: "HR Executive", description: "Operational HR & onboarding management", isSystem: true, tenantId: "default_tenant" },
        { name: "Manager", description: "Team leadership & approval management", isSystem: true, tenantId: "default_tenant" },
        { name: "Department Head", description: "Department oversight & high-limit approvals", isSystem: true, tenantId: "default_tenant" },
        { name: "Finance Admin", description: "Expense & financial audit management", isSystem: true, tenantId: "default_tenant" },
        { name: "Payroll Admin", description: "Salary & compensation management", isSystem: true, tenantId: "default_tenant" },
        { name: "IT Infra Dept", description: "Infrastructure & hardware asset administration", isSystem: true, tenantId: "default_tenant" },
        { name: "Recruiter", description: "Recruitment & sourcing management", isSystem: true, tenantId: "default_tenant" },
        { name: "Interviewer", description: "Candidate assessment & scoring", isSystem: true, tenantId: "default_tenant" },
        { name: "Employee", description: "Standard employee self-service access", isSystem: true, tenantId: "default_tenant" },
        { name: "Candidate", description: "Restricted candidate onboarding access", isSystem: true, tenantId: "default_tenant" },
        { name: "Auditor", description: "Read-only compliance & audit reviewer", isSystem: true, tenantId: "default_tenant" },
        { name: "Security Admin", description: "IAM, session governance & security event administration", isSystem: true, tenantId: "default_tenant" }
      ];

      const existingRolesList = await db.select().from(roles);
      const existingRoleNames = new Set(existingRolesList.map(r => `${r.tenantId}:${r.name}`));
      const newRoles = defaultRoles.filter(r => !existingRoleNames.has(`${r.tenantId}:${r.name}`));

      if (newRoles.length > 0) {
        await db.insert(roles).values(newRoles).onConflictDoNothing({ target: [roles.tenantId, roles.name] });
      }

      // 3. Map Permissions to Roles in Bulk
      const allPerms = await db.select().from(permissions);
      const allRoles = await db.select().from(roles);

      const permMap = new Map(allPerms.map(p => [p.code, p.id]));
      const roleMap = new Map(allRoles.map(r => [r.name, r.id]));

      const rolePermissionMappings: { roleName: string; permCodes: string[] }[] = [
        {
          roleName: "Super Admin",
          permCodes: allPerms.map(p => p.code)
        },
        {
          roleName: "HR Administrator",
          permCodes: ["employee.read", "employee.create", "employee.update", "employee.personal.read", "employee.bank.read", "employee.bank.update", "employee.export", "attendance.read", "attendance.approve", "leave.read", "leave.approve", "ats.read", "ats.manage", "expense.read", "expense.approve", "chat.access", "notification.read", "rbac.manage"]
        },
        {
          roleName: "HR Executive",
          permCodes: ["employee.read", "employee.create", "employee.update", "employee.personal.read", "attendance.read", "leave.read", "leave.approve", "ats.read", "ats.manage", "chat.access", "notification.read"]
        },
        {
          roleName: "Manager",
          permCodes: ["employee.read", "employee.personal.read", "attendance.read", "attendance.update", "attendance.approve", "leave.read", "leave.apply", "leave.approve", "inventory.read", "expense.read", "expense.create", "expense.approve", "chat.access", "notification.read"]
        },
        {
          roleName: "Finance Admin",
          permCodes: ["employee.read", "employee.bank.read", "employee.salary.read", "expense.read", "expense.approve", "expense.export", "chat.access", "notification.read"]
        },
        {
          roleName: "IT Infra Dept",
          permCodes: ["employee.read", "inventory.read", "inventory.manage", "attendance.read", "attendance.update", "leave.read", "leave.apply", "chat.access", "notification.read"]
        },
        {
          roleName: "Interviewer",
          permCodes: ["candidate.assigned.read", "candidate.evaluate", "chat.access", "notification.read"]
        },
        {
          roleName: "Employee",
          permCodes: ["employee.read", "employee.personal.read", "attendance.read", "attendance.update", "leave.read", "leave.apply", "inventory.read", "expense.read", "expense.create", "chat.access", "notification.read"]
        },
        {
          roleName: "Candidate",
          permCodes: ["notification.read"]
        }
      ];

      const existingRolePerms = await db.select().from(rolePermissions);
      const existingRolePermPairs = new Set(existingRolePerms.map(rp => `${rp.roleId}:${rp.permissionId}`));

      const rolePermValues: { roleId: number; permissionId: number }[] = [];
      for (const mapping of rolePermissionMappings) {
        const roleId = roleMap.get(mapping.roleName);
        if (!roleId) continue;

        for (const code of mapping.permCodes) {
          const permId = permMap.get(code);
          if (permId && !existingRolePermPairs.has(`${roleId}:${permId}`)) {
            rolePermValues.push({ roleId, permissionId: permId });
            existingRolePermPairs.add(`${roleId}:${permId}`);
          }
        }
      }

      if (rolePermValues.length > 0) {
        await db.insert(rolePermissions).values(rolePermValues).onConflictDoNothing();
      }

      // 4. Populate default password and roles directly on existing employees
      const defaultPasswordHash = await PasswordService.hashPassword("Password@123");
      const empRoleObj = allRoles.find(r => r.name === "Employee");
      const superAdminRoleObj = allRoles.find(r => r.name === "Super Admin");

      // 4a. Ensure Default Super Admin Account exists (empId: 2026ADM0000)
      let [superAdminEmp] = await db.select().from(employees).where(eq(employees.empId, "2026ADM0000"));
      if (!superAdminEmp) {
        const [created] = await db.insert(employees).values({
          empId: "2026ADM0000",
          name: "Super Admin",
          firstName: "Super",
          lastName: "Admin",
          email: "superadmin@esparkbiz.com",
          dept: "Administration",
          designation: "Super Administrator",
          status: "Active",
          passwordHash: defaultPasswordHash,
          tenantId: "default_tenant"
        }).returning();
        superAdminEmp = created;
      }

      const allEmpRoles = await db.select().from(employeeRoles);
      const existingEmpRolePairs = new Set(allEmpRoles.map(er => `${er.employeeId}:${er.roleId}`));
      const newEmpRoleValues: { employeeId: number; roleId: number }[] = [];

      if (superAdminEmp && superAdminRoleObj && !existingEmpRolePairs.has(`${superAdminEmp.id}:${superAdminRoleObj.id}`)) {
        newEmpRoleValues.push({
          employeeId: superAdminEmp.id,
          roleId: superAdminRoleObj.id
        });
        existingEmpRolePairs.add(`${superAdminEmp.id}:${superAdminRoleObj.id}`);
      }

      const allEmps = await db.select().from(employees);

      for (const emp of allEmps) {
        if (!emp.passwordHash) {
          await db
            .update(employees)
            .set({ passwordHash: defaultPasswordHash })
            .where(eq(employees.id, emp.id));
        }

        const targetRoleId = emp.empId === "2026ADM0000" ? superAdminRoleObj?.id : empRoleObj?.id;
        if (targetRoleId && !existingEmpRolePairs.has(`${emp.id}:${targetRoleId}`)) {
          newEmpRoleValues.push({ employeeId: emp.id, roleId: targetRoleId });
          existingEmpRolePairs.add(`${emp.id}:${targetRoleId}`);
        }
      }

      if (newEmpRoleValues.length > 0) {
        await db.insert(employeeRoles).values(newEmpRoleValues).onConflictDoNothing();
      }

      logger.info("✅ RBAC System Seeding Completed Successfully.");
    } catch (error: any) {
      logger.error(`❌ RBAC Seeding Error: ${error?.stack || error?.message || String(error)}`);
    }
  }

  /**
   * Fetches assigned roles and dynamic permissions for an employee (Cache-Aside enabled).
   */
  public static async getEmployeeRolesAndPermissions(employeeId: number): Promise<{ roles: string[]; permissions: string[] }> {
    const cacheKey = `rbac:employee:${employeeId}:permissions`;

    return await cacheService.getOrFetch(cacheKey, async () => {
      const empRoleRows = await db
        .select({ roleName: roles.name, roleId: roles.id })
        .from(employeeRoles)
        .innerJoin(roles, eq(employeeRoles.roleId, roles.id))
        .where(eq(employeeRoles.employeeId, employeeId));

      const roleNames = empRoleRows.map(r => r.roleName);
      const roleIds = empRoleRows.map(r => r.roleId);

      if (roleIds.length === 0) {
        return { roles: [], permissions: [] };
      }

      const permRows = await db
        .select({ code: permissions.code })
        .from(rolePermissions)
        .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
        .where(inArray(rolePermissions.roleId, roleIds));

      const permCodes = Array.from(new Set(permRows.map(p => p.code)));
      return { roles: roleNames, permissions: permCodes };
    }, 15 * 60 * 1000); // 15 Minutes TTL
  }
}

