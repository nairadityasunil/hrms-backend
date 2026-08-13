import { pgTable, serial, text, varchar, integer, boolean, timestamp, jsonb, index, unique } from "drizzle-orm/pg-core";


// 1. Employees & Principal Identity Table
export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  empId: varchar("emp_id", { length: 50 }).notNull().unique(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  name: text("name").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  gender: varchar("gender", { length: 20 }),
  dob: varchar("dob", { length: 20 }),
  email: varchar("email", { length: 255 }).notNull().unique(),
  phone: varchar("phone", { length: 50 }),
  dept: varchar("dept", { length: 100 }).notNull(),
  departmentId: integer("department_id"),
  subDepartmentId: integer("sub_department_id"),
  designation: varchar("designation", { length: 100 }).notNull(),
  location: varchar("location", { length: 100 }),
  manager: varchar("manager", { length: 100 }),
  empType: varchar("emp_type", { length: 50 }).default("Full-Time"),
  joiningDate: varchar("joining_date", { length: 20 }),
  probationEnd: varchar("probation_end", { length: 20 }),
  status: varchar("status", { length: 50 }).default("Active"),
  salary: integer("salary").default(0),
  incrementDue: varchar("increment_due", { length: 20 }),
  shift: varchar("shift", { length: 50 }).default("9 AM"),
  assignedHR: varchar("assigned_hr", { length: 100 }),
  skills: jsonb("skills").default([]),
  education: jsonb("education").default([]),
  experience: jsonb("experience").default([]),
  documents: jsonb("documents").default([]),
  bank: jsonb("bank").default({ bankName: "", account: "", ifsc: "", salaryMode: "Bank Transfer" }),
  credentials: jsonb("credentials").default([]),
  leaveBalance: jsonb("leave_balance").default({ CL: 7, PL: 12, SL: 5, EL: 8, UPL: 0 }),
  
  // Principal Identity Authentication Credentials
  passwordHash: text("password_hash"),
  accountState: varchar("account_state", { length: 50 }).default("ACTIVE").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  isEmailVerified: boolean("is_email_verified").default(true).notNull(),
  failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
  lockedUntil: timestamp("locked_until"),
  tokenVersion: integer("token_version").default(1).notNull(),
  lastLoginAt: timestamp("last_login_at"),

  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});



// 2. Attendance Table
export const attendance = pgTable("attendance", {
  id: varchar("id", { length: 100 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  empId: integer("emp_id").notNull(),
  date: varchar("date", { length: 20 }).notNull(),
  checkIn: varchar("check_in", { length: 20 }).default("—"),
  checkOut: varchar("check_out", { length: 20 }).default("—"),
  status: varchar("status", { length: 50 }).default("Present"),
  breaks: jsonb("breaks").default([]),
  totalHours: varchar("total_hours", { length: 50 }).default("—"),
  totalBreakTime: varchar("total_break_time", { length: 50 }).default("0m"),
  shift: varchar("shift", { length: 50 }).default("9 AM"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_attendance_emp_date").on(table.empId, table.date)
]);


// 3. Leave Requests Table
export const leaveRequests = pgTable("leave_requests", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  empId: integer("emp_id").notNull(),
  type: varchar("type", { length: 100 }).notNull(),
  from: varchar("from_date", { length: 20 }).notNull(),
  to: varchar("to_date", { length: 20 }).notNull(),
  days: integer("days").notNull(),
  reason: text("reason"),
  status: varchar("status", { length: 50 }).default("Pending"),
  appliedDate: varchar("applied_date", { length: 20 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 4. Inventory Assets Table
export const inventoryAssets = pgTable("inventory_assets", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  type: varchar("type", { length: 50 }).notNull(),
  modelName: text("model_name").notNull(),
  serialNumber: varchar("serial_number", { length: 100 }).notNull(),
  assignedTo: integer("assigned_to"),
  assignedBy: text("assigned_by").default("—"),
  assignedDate: varchar("assigned_date", { length: 20 }).default(""),
  condition: text("condition").default("Good Condition"),
  specs: text("specs"),
  accessories: text("accessories"),
  location: text("location"),
  assignmentType: text("assignment_type").default("Permanent Allocation"),
  hardwareNotes: text("hardware_notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 5. Inventory Tickets Table
export const inventoryTickets = pgTable("inventory_tickets", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  assetId: varchar("asset_id", { length: 50 }).notNull(),
  empId: integer("emp_id").notNull(),
  issue: text("issue").notNull(),
  priority: varchar("priority", { length: 20 }).default("Medium"),
  status: varchar("status", { length: 50 }).default("Pending"),
  raisedDate: varchar("raised_date", { length: 20 }).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 6. Candidates (ATS) Table
export const candidates = pgTable("candidates", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  name: text("name").notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  position: text("position").notNull(),
  experience: varchar("experience", { length: 50 }),
  status: varchar("status", { length: 50 }).default("Sourced"),
  pipelineStage: varchar("pipeline_stage", { length: 50 }).default("HR Screening"),
  location: varchar("location", { length: 100 }),
  currentCompany: text("current_company"),
  noticePeriod: varchar("notice_period", { length: 50 }),
  currentCtc: varchar("current_ctc", { length: 50 }),
  expectedCtc: varchar("expected_ctc", { length: 50 }),
  source: varchar("source", { length: 50 }),
  rating: integer("rating").default(3),
  skills: jsonb("skills").default([]),
  jobReqId: varchar("job_req_id", { length: 50 }),
  resumeSummary: jsonb("resume_summary").default({}),
  rounds: jsonb("rounds").default({}),
  offerDetails: jsonb("offer_details").default({}),
  createdAt: timestamp("created_at").defaultNow(),
});

// 7. Job Requisitions Table
export const jobRequisitions = pgTable("job_requisitions", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  title: text("title").notNull(),
  department: varchar("department", { length: 100 }).notNull(),
  location: varchar("location", { length: 100 }),
  hiringManager: text("hiring_manager"),
  recruiter: text("recruiter"),
  openingsCount: integer("openings_count").default(1),
  filledCount: integer("filled_count").default(0),
  budgetRange: varchar("budget_range", { length: 100 }),
  status: varchar("status", { length: 50 }).default("Active"),
  createdDate: varchar("created_date", { length: 20 }),
  experienceRequired: varchar("experience_required", { length: 50 }),
  description: text("description"),
  requiredSkills: jsonb("required_skills").default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

// 8. Chat Channels Table
export const chatChannels = pgTable("chat_channels", {
  id: varchar("id", { length: 100 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  type: varchar("type", { length: 20 }).default("group"),
  name: text("name").notNull(),
  description: text("description"),
  createdById: integer("created_by_id"),
  memberIds: jsonb("member_ids").default([]),
  dept: varchar("dept", { length: 100 }),
  isPrivate: boolean("is_private").default(false),
  createdAt: varchar("created_at", { length: 50 }),
});

// 9. Chat Messages Table
export const chatMessages = pgTable("chat_messages", {
  id: varchar("id", { length: 100 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  channelId: varchar("channel_id", { length: 100 }).notNull(),
  senderId: integer("sender_id").notNull(),
  senderName: text("sender_name").notNull(),
  senderRole: text("sender_role"),
  text: text("text").notNull(),
  timestamp: varchar("timestamp", { length: 50 }),
  fileUrl: text("file_url"),
  fileName: text("file_name"),
  fileType: varchar("file_type", { length: 50 }),
  reactions: jsonb("reactions").default([]),
  replyToId: varchar("reply_to_id", { length: 100 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// 10. Expense Claims Table
export const expenseClaims = pgTable("expense_claims", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  empId: integer("emp_id").notNull(),
  category: varchar("category", { length: 100 }).notNull(),
  amount: integer("amount").notNull(),
  date: varchar("date", { length: 20 }).notNull(),
  description: text("description"),
  status: varchar("status", { length: 50 }).default("Pending"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 11. Notifications Table
export const notifications = pgTable("notifications", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  title: text("title").notNull(),
  message: text("message").notNull(),
  module: varchar("module", { length: 100 }),
  priority: varchar("priority", { length: 20 }).default("Medium"),
  read: boolean("read").default(false),
  date: varchar("date", { length: 20 }),
  createdAt: timestamp("created_at").defaultNow(),
});

// ============================================================================
// ENTERPRISE AUTHENTICATION & AUTHORIZATION SCHEMA (RBAC + ABAC + SESSIONS)
// ============================================================================

// 12. Roles Table (with tenant isolation & hierarchy)
export const roles = pgTable("roles", {
  id: serial("id").primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  name: varchar("name", { length: 50 }).notNull(),
  description: text("description"),
  parentRoleId: integer("parent_role_id"),
  isSystem: boolean("is_system").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  unique("uq_roles_tenant_name").on(table.tenantId, table.name)
]);

// 13. Permissions Table
export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 100 }).notNull().unique(),
  module: varchar("module", { length: 50 }).notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 14. Role Permissions Junction Table
export const rolePermissions = pgTable("role_permissions", {
  id: serial("id").primaryKey(),
  roleId: integer("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  permissionId: integer("permission_id").notNull().references(() => permissions.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  unique("uq_role_permissions").on(table.roleId, table.permissionId)
]);

// 15. Employee Roles Junction Table (Unified Identity Direct Link)
export const employeeRoles = pgTable("employee_roles", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  roleId: integer("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  unique("uq_employee_roles").on(table.employeeId, table.roleId)
]);

// 16. Active Sessions & Refresh Tokens Table
export const sessions = pgTable("sessions", {
  id: varchar("id", { length: 100 }).primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  refreshTokenHash: text("refresh_token_hash").notNull(),
  deviceName: text("device_name"),
  ipAddress: varchar("ip_address", { length: 50 }),
  userAgent: text("user_agent"),
  isRevoked: boolean("is_revoked").default(false).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  lastActiveAt: timestamp("last_active_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  index("idx_sessions_emp_revoked").on(table.employeeId, table.isRevoked)
]);


// 17. Password History (Prevent reuse of last 5 passwords)
export const passwordHistory = pgTable("password_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 18. Security Events & Audit Table (Brute Force, Lockout, Token Reuse)
export const securityEvents = pgTable("security_events", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => employees.id, { onDelete: "set null" }),
  eventType: varchar("event_type", { length: 100 }).notNull(),
  severity: varchar("severity", { length: 20 }).default("HIGH").notNull(),
  ipAddress: varchar("ip_address", { length: 50 }),
  userAgent: text("user_agent"),
  details: jsonb("details").default({}),
  createdAt: timestamp("created_at").defaultNow(),
});

// 19. Machine-to-Machine API Keys Table
export const apiKeys = pgTable("api_keys", {
  id: varchar("id", { length: 100 }).primaryKey(),
  name: varchar("name", { length: 100 }).notNull(),
  keyHash: text("key_hash").notNull(),
  scopes: jsonb("scopes").default([]).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 20. Login History Table
export const loginHistory = pgTable("login_history", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => employees.id, { onDelete: "set null" }),
  email: varchar("email", { length: 255 }).notNull(),
  status: varchar("status", { length: 20 }).notNull(),
  ipAddress: varchar("ip_address", { length: 50 }),
  userAgent: text("user_agent"),
  failReason: text("fail_reason"),
  createdAt: timestamp("created_at").defaultNow(),
});

// 21. Audit Logs Table
export const auditLogs = pgTable("audit_logs", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").references(() => employees.id, { onDelete: "set null" }),
  action: varchar("action", { length: 100 }).notNull(),
  resource: varchar("resource", { length: 100 }).notNull(),
  resourceId: varchar("resource_id", { length: 100 }),
  ipAddress: varchar("ip_address", { length: 50 }),
  details: jsonb("details").default({}),
  createdAt: timestamp("created_at").defaultNow(),
});

// 22. Password Reset Tokens Table
export const passwordResets = pgTable("password_resets", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  isUsed: boolean("is_used").default(false).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 23. User Invitations Table
export const userInvitations = pgTable("user_invitations", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull(),
  tokenHash: text("token_hash").notNull(),
  roleName: varchar("role_name", { length: 50 }).default("Employee").notNull(),
  invitedBy: integer("invited_by").references(() => employees.id, { onDelete: "set null" }),
  isUsed: boolean("is_used").default(false).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 24. Email Verifications Table
export const emailVerifications = pgTable("email_verifications", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  email: varchar("email", { length: 255 }).notNull(),
  tokenHash: text("token_hash").notNull(),
  isUsed: boolean("is_used").default(false).notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 25. MFA Methods Table (TOTP Secret)
export const mfaMethods = pgTable("mfa_methods", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  type: varchar("type", { length: 20 }).default("TOTP").notNull(),
  secret: text("secret").notNull(),
  isEnabled: boolean("is_enabled").default(false).notNull(),
  lastVerifiedAt: timestamp("last_verified_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => [
  unique("uq_mfa_employee_type").on(table.employeeId, table.type)
]);

// 26. MFA Recovery Codes Table
export const mfaRecoveryCodes = pgTable("mfa_recovery_codes", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  codeHash: text("code_hash").notNull(),
  isUsed: boolean("is_used").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 27. Temporary Permission Elevation Grants
export const temporaryPermissions = pgTable("temporary_permissions", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id, { onDelete: "cascade" }),
  permissionCode: varchar("permission_code", { length: 100 }).notNull(),
  grantedBy: integer("granted_by").notNull().references(() => employees.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 28. Approval Authority Limits
export const approvalLimits = pgTable("approval_limits", {
  id: serial("id").primaryKey(),
  roleName: varchar("role_name", { length: 50 }).notNull(),
  module: varchar("module", { length: 50 }).notNull(),
  limitAmount: integer("limit_amount").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 29. Segregation of Duties (SoD) Rules
export const sodRules = pgTable("sod_rules", {
  id: serial("id").primaryKey(),
  permissionA: varchar("permission_a", { length: 100 }).notNull(),
  permissionB: varchar("permission_b", { length: 100 }).notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// 30. Tenants Table (Multi-Tenant Governance)
export const tenants = pgTable("tenants", {
  id: varchar("id", { length: 50 }).primaryKey(),
  name: text("name").notNull(),
  domain: varchar("domain", { length: 100 }),
  status: varchar("status", { length: 20 }).default("Active").notNull(),
  adminEmail: varchar("admin_email", { length: 255 }),
  maxUsers: integer("max_users").default(500).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});



// 32. ATS Candidates Table
export const atsCandidates = pgTable("ats_candidates", {
  id: varchar("id", { length: 50 }).primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  name: text("name").notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  phone: varchar("phone", { length: 50 }),
  position: varchar("position", { length: 100 }).notNull(),
  experience: varchar("experience", { length: 50 }),
  status: varchar("status", { length: 50 }).default("Interviewing"),
  pipelineStage: varchar("pipeline_stage", { length: 50 }).default("Sourced"),
  location: varchar("location", { length: 100 }),
  currentCompany: varchar("current_company", { length: 100 }),
  noticePeriod: varchar("notice_period", { length: 50 }),
  currentCtc: varchar("current_ctc", { length: 50 }),
  expectedCtc: varchar("expected_ctc", { length: 50 }),
  source: varchar("source", { length: 50 }),
  rating: integer("rating").default(4),
  skills: jsonb("skills").default([]),
  jobReqId: varchar("job_req_id", { length: 50 }),
  resumeSummary: jsonb("resume_summary").default({}),
  rounds: jsonb("rounds").default({}),
  communicationLog: jsonb("communication_log").default([]),
  createdAt: timestamp("created_at").defaultNow(),
});

// 33. Departments Table (Hierarchy: Main Department -> Sub Department)
export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  name: text("name").notNull(),
  shortName: varchar("short_name", { length: 20 }),
  parentDepartmentId: integer("parent_department_id"),
  status: varchar("status", { length: 20 }).default("Active").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  unique("uq_departments_tenant_short_name").on(table.tenantId, table.shortName)
]);

// 34. Employee ID Counter Table (Atomic sequence tracking by tenant + main department + year)
export const employeeIdCounters = pgTable("employee_id_counters", {
  id: serial("id").primaryKey(),
  tenantId: varchar("tenant_id", { length: 50 }).default("default_tenant").notNull(),
  departmentId: integer("department_id").notNull().references(() => departments.id, { onDelete: "cascade" }),
  year: integer("year").notNull(),
  sequence: integer("sequence").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  unique("uq_emp_counter_tenant_dept_year").on(table.tenantId, table.departmentId, table.year)
]);



