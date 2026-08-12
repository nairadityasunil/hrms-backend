import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { ConfigService } from "../config/env";

export class DatabaseService {
  private static instance: DatabaseService;
  public db: ReturnType<typeof drizzle<typeof schema>>;
  private client: postgres.Sql;

  private constructor() {
    const config = ConfigService.getInstance();
    const isLocal = config.supabaseUrl.includes("localhost") || config.supabaseUrl.includes("127.0.0.1");
    this.client = postgres(config.supabaseUrl, {
      max: 20,
      idle_timeout: 30,
      max_lifetime: 1800,
      prepare: false,
      ssl: isLocal ? false : "require",
      connect_timeout: 10
    });

    this.db = drizzle(this.client, { schema });
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public async syncSchema(): Promise<void> {
    try {
      await this.client.unsafe(`
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS password_hash TEXT;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS account_state VARCHAR(50) DEFAULT 'ACTIVE';
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS is_email_verified BOOLEAN DEFAULT true;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS failed_login_attempts INTEGER DEFAULT 0;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS locked_until TIMESTAMP;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS token_version INTEGER DEFAULT 1;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMP;
        ALTER TABLE employees ADD COLUMN IF NOT EXISTS tenant_id VARCHAR(50) DEFAULT 'default_tenant';

        CREATE TABLE IF NOT EXISTS roles (
          id SERIAL PRIMARY KEY,
          tenant_id VARCHAR(50) DEFAULT 'default_tenant' NOT NULL,
          name VARCHAR(50) NOT NULL,
          description TEXT,
          parent_role_id INTEGER,
          is_system BOOLEAN DEFAULT true NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          CONSTRAINT uq_roles_tenant_name UNIQUE (tenant_id, name)
        );

        CREATE TABLE IF NOT EXISTS permissions (
          id SERIAL PRIMARY KEY,
          code VARCHAR(100) NOT NULL UNIQUE,
          module VARCHAR(50) NOT NULL,
          description TEXT,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS role_permissions (
          id SERIAL PRIMARY KEY,
          role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
          permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
          created_at TIMESTAMP DEFAULT NOW(),
          CONSTRAINT uq_role_permissions UNIQUE (role_id, permission_id)
        );

        CREATE TABLE IF NOT EXISTS employee_roles (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
          created_at TIMESTAMP DEFAULT NOW(),
          CONSTRAINT uq_employee_roles UNIQUE (employee_id, role_id)
        );

        CREATE TABLE IF NOT EXISTS mfa_methods (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          type VARCHAR(20) DEFAULT 'TOTP' NOT NULL,
          secret TEXT NOT NULL,
          is_enabled BOOLEAN DEFAULT false NOT NULL,
          last_verified_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW(),
          CONSTRAINT uq_mfa_employee_type UNIQUE (employee_id, type)
        );

        CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          code_hash TEXT NOT NULL,
          is_used BOOLEAN DEFAULT false NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS sessions (
          id VARCHAR(100) PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          tenant_id VARCHAR(50) DEFAULT 'default_tenant' NOT NULL,
          refresh_token_hash TEXT NOT NULL,
          device_name TEXT,
          ip_address VARCHAR(50),
          user_agent TEXT,
          is_revoked BOOLEAN DEFAULT false NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          last_active_at TIMESTAMP DEFAULT NOW() NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS password_history (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS security_events (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
          event_type VARCHAR(100) NOT NULL,
          severity VARCHAR(20) DEFAULT 'HIGH' NOT NULL,
          ip_address VARCHAR(50),
          user_agent TEXT,
          details JSONB DEFAULT '{}',
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS api_keys (
          id VARCHAR(100) PRIMARY KEY,
          name VARCHAR(100) NOT NULL,
          key_hash TEXT NOT NULL,
          scopes JSONB DEFAULT '[]' NOT NULL,
          is_active BOOLEAN DEFAULT true NOT NULL,
          expires_at TIMESTAMP,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS login_history (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
          email VARCHAR(255) NOT NULL,
          status VARCHAR(20) NOT NULL,
          ip_address VARCHAR(50),
          user_agent TEXT,
          fail_reason TEXT,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS audit_logs (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
          action VARCHAR(100) NOT NULL,
          resource VARCHAR(100) NOT NULL,
          resource_id VARCHAR(100),
          ip_address VARCHAR(50),
          details JSONB DEFAULT '{}',
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS password_resets (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          token_hash TEXT NOT NULL,
          is_used BOOLEAN DEFAULT false NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS user_invitations (
          id SERIAL PRIMARY KEY,
          email VARCHAR(255) NOT NULL,
          token_hash TEXT NOT NULL,
          role_name VARCHAR(50) DEFAULT 'Employee' NOT NULL,
          invited_by INTEGER REFERENCES employees(id) ON DELETE SET NULL,
          is_used BOOLEAN DEFAULT false NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS email_verifications (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          email VARCHAR(255) NOT NULL,
          token_hash TEXT NOT NULL,
          is_used BOOLEAN DEFAULT false NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS temporary_permissions (
          id SERIAL PRIMARY KEY,
          employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          permission_code VARCHAR(100) NOT NULL,
          granted_by INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
          reason TEXT NOT NULL,
          expires_at TIMESTAMP NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS approval_limits (
          id SERIAL PRIMARY KEY,
          role_name VARCHAR(50) NOT NULL,
          module VARCHAR(50) NOT NULL,
          limit_amount INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );

        CREATE TABLE IF NOT EXISTS tenants (
          id VARCHAR(50) PRIMARY KEY,
          name TEXT NOT NULL,
          domain VARCHAR(100),
          status VARCHAR(20) DEFAULT 'Active' NOT NULL,
          admin_email VARCHAR(255),
          max_users INTEGER DEFAULT 500 NOT NULL,
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        );

        INSERT INTO tenants (id, name, domain, status, admin_email, max_users)
        VALUES ('default_tenant', 'eSparkBiz Platform', 'esparkbiz.com', 'Active', 'superadmin@esparkbiz.com', 1000)
        ON CONFLICT (id) DO NOTHING;

        CREATE TABLE IF NOT EXISTS sod_rules (
          id SERIAL PRIMARY KEY,
          permission_a VARCHAR(100) NOT NULL,
          permission_b VARCHAR(100) NOT NULL,
          description TEXT NOT NULL,
          created_at TIMESTAMP DEFAULT NOW()
        );
      `);
    } catch (err: any) {
      // Schema sync warning
    }
  }

  public getDb() {
    return this.db;
  }
}

export const db = DatabaseService.getInstance().getDb();
