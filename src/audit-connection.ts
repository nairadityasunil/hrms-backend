import dns from "dns";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import postgres from "postgres";
import pg from "pg";
import { fileURLToPath } from "url";

// Ensure dotenv loads from backend/.env
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const envPath = path.resolve(__dirname, "../.env");

console.log("==================================================");
console.log("🚀 SUPABASE POSTGRESQL CONNECTION AUDIT RUNNER");
console.log("==================================================");

// Task 1: Environment Variables Audit
console.log("\n--- TASK 1: ENVIRONMENT VARIABLES AUDIT ---");
console.log("Env File Path:", envPath);
console.log("Env File Exists:", fs.existsSync(envPath));

const envResult = dotenv.config({ path: envPath });
if (envResult.error) {
  console.error("❌ dotenv load error:", envResult.error);
} else {
  console.log("✅ dotenv loaded successfully.");
}

const rawUrl = process.env.SUPABASE_URL || process.env.DATABASE_URL || "";
console.log("Raw SUPABASE_URL length:", rawUrl.length);
console.log("Contains leading/trailing whitespace:", rawUrl !== rawUrl.trim());
console.log("Contains newline/carriage return:", /[\r\n]/.test(rawUrl));

const cleanUrl = rawUrl.trim().replace(/[\r\n]/g, "");
const maskedUrl = cleanUrl.replace(/:[^:@]+@/, ":****@");
console.log("Cleaned Masked SUPABASE_URL:", maskedUrl);

// Task 2: Connection URI Validation
console.log("\n--- TASK 2: CONNECTION URI PARSING & VALIDATION ---");
try {
  const parsed = new URL(cleanUrl);
  console.log("Protocol     :", parsed.protocol);
  console.log("Username     :", parsed.username);
  console.log("Password Enc :", parsed.password.includes("%") ? "URL Encoded (% detected)" : "Raw string");
  console.log("Password Dec :", decodeURIComponent(parsed.password).replace(/./g, "*"));
  console.log("Hostname     :", parsed.hostname);
  console.log("Port         :", parsed.port);
  console.log("Database     :", parsed.pathname.replace("/", ""));
  console.log("Search Params:", parsed.search);
  
  if (parsed.port === "6543") {
    console.log("ℹ️  Pooler Mode: Port 6543 = TRANSACTION POOLER (Supavisor). Note: Prepared statements MUST be disabled!");
  } else if (parsed.port === "5432") {
    console.log("ℹ️  Pooler Mode: Port 5432 = SESSION POOLER or Direct Connection.");
  }
} catch (e: any) {
  console.error("❌ URI Parse Error:", e.message);
}

// Task 5: Print Versions
console.log("\n--- TASK 5: SYSTEM & PACKAGE VERSIONS ---");
console.log("Node.js Version :", process.version);
console.log("Platform        :", process.platform, process.arch);

try {
  const pkgPath = path.resolve(__dirname, "../package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
  console.log("postgres (porsager):", pkg.dependencies?.postgres || "not listed");
  console.log("pg (node-postgres) :", pkg.dependencies?.pg || "not listed");
  console.log("drizzle-orm        :", pkg.dependencies?.["drizzle-orm"] || "not listed");
  console.log("typescript         :", pkg.devDependencies?.typescript || "not listed");
} catch (e: any) {
  console.error("Could not read package.json:", e.message);
}

// Task 6: Inspect Network & DNS Resolution
console.log("\n--- TASK 6: NETWORK LAYER & DNS RESOLUTION ---");
async function inspectDNS(hostname: string) {
  console.log(`Resolving DNS for: ${hostname}`);
  return new Promise<dns.LookupAddress[]>((resolve) => {
    dns.lookup(hostname, { all: true }, (err, addresses) => {
      if (err) {
        console.error("❌ DNS Lookup Error:", err.message);
        resolve([]);
      } else {
        console.log("✅ DNS Resolved Addresses:", addresses);
        resolve(addresses);
      }
    });
  });
}

// Main test execution
async function runAudit() {
  const urlObj = new URL(cleanUrl);
  const host = urlObj.hostname;
  const addresses = await inspectDNS(host);

  // Test Matrix: Drivers (postgres vs pg), SSL settings, prepare settings, and IPv4 ordering
  console.log("\n==================================================");
  console.log("⚡ TASK 3, 4, 6 & 7: EXECUTING DRIVER & SSL MATRIX TESTS");
  console.log("==================================================");

  // Test A: porsager/postgres default (Node default DNS)
  await testPorsagerPostgres("porsager/postgres (default DNS, prepare: false, ssl: require)", cleanUrl, { prepare: false, ssl: "require" });
  await testPorsagerPostgres("porsager/postgres (default DNS, prepare: false, ssl: { rejectUnauthorized: false })", cleanUrl, { prepare: false, ssl: { rejectUnauthorized: false } });
  
  // Test B: porsager/postgres with ipv4first DNS order
  console.log("\nSetting dns.setDefaultResultOrder('ipv4first')...");
  dns.setDefaultResultOrder("ipv4first");
  await testPorsagerPostgres("porsager/postgres (ipv4first, prepare: false, ssl: require)", cleanUrl, { prepare: false, ssl: "require" });
  await testPorsagerPostgres("porsager/postgres (ipv4first, prepare: false, ssl: { rejectUnauthorized: false })", cleanUrl, { prepare: false, ssl: { rejectUnauthorized: false } });

  // Test C: node-postgres (pg) Client with ipv4first
  await testNodePostgres("node-postgres / pg.Client (ipv4first, ssl: { rejectUnauthorized: false })", cleanUrl, { ssl: { rejectUnauthorized: false } });
  await testNodePostgres("node-postgres / pg.Client (ipv4first, ssl: true)", cleanUrl, { ssl: true });
  await testNodePostgres("node-postgres / pg.Client (ipv4first, ssl: require)", cleanUrl, { ssl: "require" });

  // Test D: If host resolved to explicit IP addresses, test connecting directly to the IP
  for (const addr of addresses) {
    if (addr.family === 4) {
      console.log(`\nTesting Direct Connection to IPv4: ${addr.address}`);
      const directIpUrl = cleanUrl.replace(host, addr.address);
      // Pass host header / servername via options if driver supports
      await testNodePostgres(`node-postgres via explicit IPv4 (${addr.address})`, cleanUrl, { host: addr.address, ssl: { rejectUnauthorized: false, servername: host } });
    }
  }

  // Test E: Also test Port 5432 Session Pooler if Port 6543 timed out
  if (urlObj.port === "6543") {
    console.log("\n--- TESTING ALTERNATE PORT 5432 (SESSION POOLER) ---");
    const port5432Url = cleanUrl.replace(":6543/", ":5432/");
    await testPorsagerPostgres("porsager/postgres (Port 5432 Session Pooler, prepare: false)", port5432Url, { prepare: false, ssl: "require" });
    await testNodePostgres("node-postgres (Port 5432 Session Pooler)", port5432Url, { ssl: { rejectUnauthorized: false } });
  }

  console.log("\n==================================================");
  console.log("🏁 AUDIT COMPLETED");
  console.log("==================================================");
}

async function testPorsagerPostgres(label: string, connectionString: string, opts: any) {
  console.log(`\n🔹 Testing [${label}]...`);
  const start = Date.now();
  try {
    const sql = postgres(connectionString, {
      max: 1,
      connect_timeout: 5,
      ...opts
    });
    const res = await sql`SELECT NOW() as now, current_database() as db;`;
    const elapsed = Date.now() - start;
    console.log(`✅ SUCCESS in ${elapsed}ms! DB: ${res[0].db}, Time: ${res[0].now}`);
    await sql.end();
    return true;
  } catch (err: any) {
    const elapsed = Date.now() - start;
    console.error(`❌ FAILED in ${elapsed}ms! Error Name: ${err.name}, Code: ${err.code}, Message: ${err.message}`);
    if (err.stack) console.error("Stack trace:", err.stack);
    return false;
  }
}

async function testNodePostgres(label: string, connectionString: string, extraOpts: any = {}) {
  console.log(`\n🔹 Testing [${label}]...`);
  const start = Date.now();
  
  try {
    const client = new pg.Client({
      connectionString,
      connectionTimeoutMillis: 5000,
      ...extraOpts
    });
    
    await client.connect();
    const res = await client.query("SELECT NOW() as now, current_database() as db;");
    const elapsed = Date.now() - start;
    console.log(`✅ SUCCESS in ${elapsed}ms! DB: ${res.rows[0].db}, Time: ${res.rows[0].now}`);
    await client.end();
    return true;
  } catch (err: any) {
    const elapsed = Date.now() - start;
    console.error(`❌ FAILED in ${elapsed}ms! Error Name: ${err.name}, Code: ${err.code}, Message: ${err.message}`);
    if (err.stack) console.error("Stack trace:", err.stack);
    return false;
  }
}

runAudit();
