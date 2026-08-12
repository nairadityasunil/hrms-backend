import { db } from "./src/db/index";
import { employees, roles, employeeRoles } from "./src/db/schema";
import { eq, ne, and } from "drizzle-orm";
import { RbacService } from "./src/services/RbacService";

async function fixSuperAdmin() {
  console.log("--------------------------------------------------");
  console.log("🔒 ENFORCING SINGLE SUPER ADMIN ACCOUNT ARCHITECTURE");
  console.log("--------------------------------------------------");

  // 1. Fetch Super Admin role
  const [saRole] = await db.select().from(roles).where(eq(roles.name, "Super Admin"));
  if (!saRole) {
    console.log("Super Admin role not found in DB.");
    process.exit(0);
  }

  // 2. Fetch Super Admin employee (2026ADM0000)
  const [saEmp] = await db.select().from(employees).where(eq(employees.empId, "2026ADM0000"));
  if (!saEmp) {
    console.log("Super Admin employee (2026ADM0000) not found in DB.");
    process.exit(0);
  }

  console.log(`Single Super Admin Account ID: ${saEmp.id} (${saEmp.empId} - ${saEmp.name})`);

  // 3. Remove Super Admin role from any employee other than saEmp.id
  const deleted = await db.delete(employeeRoles).where(
    and(
      eq(employeeRoles.roleId, saRole.id),
      ne(employeeRoles.employeeId, saEmp.id)
    )
  ).returning();

  console.log(`Removed Super Admin role from ${deleted.length} unauthorized non-SuperAdmin accounts.`);

  // 4. Ensure saEmp has Super Admin role
  const [existingSaRole] = await db.select().from(employeeRoles).where(
    and(
      eq(employeeRoles.roleId, saRole.id),
      eq(employeeRoles.employeeId, saEmp.id)
    )
  );

  if (!existingSaRole) {
    await db.insert(employeeRoles).values({
      employeeId: saEmp.id,
      roleId: saRole.id
    });
    console.log("Granted Super Admin role to single Super Admin account (2026ADM0000).");
  }

  // 5. Re-run RbacService.seedRbac()
  console.log("Running RbacService.seedRbac() verification...");
  await RbacService.seedRbac();

  console.log("✅ SINGLE SUPER ADMIN AUDIT COMPLETED SUCCESSFULLY.");
  process.exit(0);
}

fixSuperAdmin().catch((err) => {
  console.error("Fix error:", err);
  process.exit(1);
});
