import { ErrorCatalog, ErrorCatalogItem } from "./error.catalog";

export class AppException extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly errors: any[];
  public readonly meta: Record<string, any>;

  constructor(catalogItem: ErrorCatalogItem, customMessage?: string, errors: any[] = [], meta: Record<string, any> = {}) {
    super(customMessage || catalogItem.message);
    this.name = this.constructor.name;
    this.status = catalogItem.status;
    this.code = catalogItem.code;
    this.errors = errors;
    this.meta = meta;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationException extends AppException {
  constructor(message = "Input validation failed", errors: any[] = []) {
    super(ErrorCatalog.VALIDATION_ERROR, message, errors);
  }
}

export class AuthenticationException extends AppException {
  constructor(catalogItem: ErrorCatalogItem = ErrorCatalog.AUTH_UNAUTHORIZED, customMessage?: string) {
    super(catalogItem, customMessage);
  }
}

export class AuthorizationException extends AppException {
  constructor(catalogItem: ErrorCatalogItem = ErrorCatalog.PERMISSION_DENIED, customMessage?: string) {
    super(catalogItem, customMessage);
  }
}

export class NotFoundException extends AppException {
  constructor(catalogItem: ErrorCatalogItem, customMessage?: string) {
    super(catalogItem, customMessage);
  }
}

export class ConflictException extends AppException {
  constructor(catalogItem: ErrorCatalogItem = ErrorCatalog.DUPLICATE_RESOURCE, customMessage?: string) {
    super(catalogItem, customMessage);
  }
}

export class BusinessException extends AppException {
  constructor(message: string, code = "BUSINESS_RULE_VIOLATION", status = 422) {
    super({ status, code, message });
  }
}

export class RateLimitException extends AppException {
  constructor(message = "Rate limit exceeded. Please try again later.") {
    super(ErrorCatalog.RATE_LIMIT_EXCEEDED, message);
  }
}

export class DatabaseException extends AppException {
  constructor(message = "Database operation failed", details: any = {}) {
    super(ErrorCatalog.DATABASE_ERROR, message, [], details);
  }
}

export class ExternalServiceException extends AppException {
  constructor(serviceName: string, message?: string) {
    super(ErrorCatalog.EXTERNAL_SERVICE_ERROR, message || `Integration with ${serviceName} failed.`);
  }
}
