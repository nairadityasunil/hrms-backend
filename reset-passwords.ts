import dotenv from "dotenv";
dotenv.config();

import { db } from "./src/db/index";
import { employees } from "./src/db/schema";
import { eq, isNull } from "drizzle-orm";
import bcrypt from "bcryptjs";

async function resetAllPasswords() {
  console.log("=================================================");
  console.log("🔑 RESETTING ALL EMPLOYEE PASSWORDS TO Password@123");
  console.log("=================================================");

  const DEFAULT_PASSWORD = "Password@123";
  const salt = await bcrypt.genSalt(10);
  const hash = await bcrypt.hash(DEFAULT_PASSWORD, salt);

  // Fetch ALL employees
  const allEmps = await db.select({ 
    id: employees.id, 
    empId: employees.empId, 
    name: employees.name, 
    dept: employees.dept,
    hasHash: employees.passwordHash 
  }).from(employees);

  console.log(`\nFound ${allEmps.length} employees total.`);
  
  let withHash = 0;
  let withoutHash = 0;
  
  for (const emp of allEmps) {
    if (!emp.hasHash) withoutHash++;
    else withHash++;
  }
  
  console.log(`  ✅ Already have password: ${withHash}`);
  console.log(`  ❌ Missing password hash: ${withoutHash}`);

  // Update ALL employees regardless (force reset)
  console.log("\nForce-resetting ALL passwords to Password@123...");
  
  const result = await db
    .update(employees)
    .set({ 
      passwordHash: hash,
      failedLoginAttempts: 0,
      lockedUntil: null,
      accountState: "ACTIVE",
      isActive: true
    });

  console.log(`\n✅ Done! All ${allEmps.length} employees now have password: ${DEFAULT_PASSWORD}`);
  console.log("\nEmployee credentials:");
  console.log("─────────────────────────────────────────────────────────────────");
  for (const emp of allEmps) {
    console.log(`  ${(emp.empId || '').padEnd(14)} | ${emp.name.padEnd(22)} | ${(emp.dept || '').padEnd(15)} | Password@123`);
  }
  console.log("─────────────────────────────────────────────────────────────────");
  process.exit(0);
}

resetAllPasswords().catch(err => {
  console.error("❌ Error:", err.message);
  process.exit(1);
});
