import { db } from "./db/index";
import { sql } from "drizzle-orm";

async function testDrizzle() {
  console.log("Testing Drizzle ORM query execution...");
  try {
    const res = await db.execute(sql`SELECT NOW() as current_time, current_database() as db_name, version() as version;`);
    console.log("✅ DRIZZLE ORM QUERY EXECUTED SUCCESSFULLY!");
    console.log("Result:", res[0]);
    process.exit(0);
  } catch (err: any) {
    console.error("❌ Drizzle ORM Query Error:", err.message);
    process.exit(1);
  }
}

testDrizzle();
