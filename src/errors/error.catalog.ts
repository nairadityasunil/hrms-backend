export interface ErrorCatalogItem {
  status: number;
  code: string;
  message: string;
}

export const ErrorCatalog = {
  // Authentication & Session Errors
  AUTH_INVALID_CREDENTIALS: { status: 401, code: "AUTH_INVALID_CREDENTIALS", message: "Invalid email or password." },
  AUTH_ACCOUNT_LOCKED: { status: 423, code: "AUTH_ACCOUNT_LOCKED", message: "Account is temporarily locked due to consecutive failed attempts." },
  AUTH_TOKEN_EXPIRED: { status: 401, code: "AUTH_TOKEN_EXPIRED", message: "Access token has expired." },
  AUTH_SESSION_REVOKED: { status: 401, code: "AUTH_SESSION_REVOKED", message: "Session has been terminated or revoked." },
  AUTH_UNAUTHORIZED: { status: 401, code: "AUTH_UNAUTHORIZED", message: "Authentication required to access this resource." },

  // Authorization Errors
  PERMISSION_DENIED: { status: 403, code: "PERMISSION_DENIED", message: "Forbidden. Insufficient permissions." },
  ADMIN_REQUIRED: { status: 403, code: "ADMIN_REQUIRED", message: "Forbidden. Administrative access required." },

  // Resource Not Found Errors
  EMPLOYEE_NOT_FOUND: { status: 404, code: "EMPLOYEE_NOT_FOUND", message: "Employee profile not found." },
  LEAVE_NOT_FOUND: { status: 404, code: "LEAVE_NOT_FOUND", message: "Leave request record not found." },
  EXPENSE_NOT_FOUND: { status: 404, code: "EXPENSE_NOT_FOUND", message: "Expense claim record not found." },
  INVENTORY_NOT_FOUND: { status: 404, code: "INVENTORY_NOT_FOUND", message: "Inventory asset not found." },
  ATS_CANDIDATE_NOT_FOUND: { status: 404, code: "ATS_CANDIDATE_NOT_FOUND", message: "Job candidate record not found." },
  NOTIFICATION_NOT_FOUND: { status: 404, code: "NOTIFICATION_NOT_FOUND", message: "Notification record not found." },

  // Conflict Errors
  EMPLOYEE_EMAIL_EXISTS: { status: 409, code: "EMPLOYEE_EMAIL_EXISTS", message: "An employee with this email already exists." },
  EMPLOYEE_ID_EXISTS: { status: 409, code: "EMPLOYEE_ID_EXISTS", message: "Employee ID already assigned." },
  DUPLICATE_RESOURCE: { status: 409, code: "DUPLICATE_RESOURCE", message: "Resource already exists." },

  // Validation & Formatting Errors
  VALIDATION_ERROR: { status: 400, code: "VALIDATION_ERROR", message: "Input validation failed." },
  BAD_REQUEST: { status: 400, code: "BAD_REQUEST", message: "Bad request payload or parameters." },

  // System & External Failures
  DATABASE_ERROR: { status: 500, code: "DATABASE_ERROR", message: "A database error occurred." },
  RATE_LIMIT_EXCEEDED: { status: 429, code: "RATE_LIMIT_EXCEEDED", message: "Too many requests. Please try again later." },
  EXTERNAL_SERVICE_ERROR: { status: 502, code: "EXTERNAL_SERVICE_ERROR", message: "An external service integration failed." },
  INTERNAL_SERVER_ERROR: { status: 500, code: "INTERNAL_SERVER_ERROR", message: "An internal server error occurred." }
} as const;
