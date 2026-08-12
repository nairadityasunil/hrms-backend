import postgres from "postgres";
import dotenv from "dotenv";

dotenv.config();

export async function checkConnection() {
  const url = process.env.SUPABASE_URL || process.env.DATABASE_URL;

  console.log("--------------------------------------------------");
  console.log("🔍 Testing Supabase PostgreSQL Database Connection");
  console.log("--------------------------------------------------");

  if (!url) {
    console.error("❌ SUPABASE_URL is missing in backend/.env file.");
    process.exit(1);
  }

  const maskedUrl = url.replace(/:[^:@]+@/, ":****@");
  console.log("Connection URI:", maskedUrl);

  try {
    const sql = postgres(url, { max: 1, connect_timeout: 10, prepare: false, ssl: "require" });
    const result = await sql`SELECT NOW() as current_time, current_database() as db_name, version() as version;`;
    
    console.log("\n✅ CONNECTION VERIFIED SUCCESSFULLY!");
    console.log("--------------------------------------------------");
    console.log("Database Name    :", result[0].db_name);
    console.log("Server Timestamp :", result[0].current_time);
    console.log("PostgreSQL Ver   :", result[0].version.split(",")[0]);
    console.log("--------------------------------------------------");
    
    await sql.end();
    process.exit(0);
  } catch (error: any) {
    console.error("\n❌ Database Connection Failed!");
    console.error("Error Name   :", error.name);
    console.error("Error Code   :", error.code);
    console.error("Error Message:", error.message);
    if (error.stack) console.error("Stack Trace  :", error.stack);
    process.exit(1);
  }
}

checkConnection();
