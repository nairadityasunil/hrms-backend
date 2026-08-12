import { Request, Response, NextFunction } from "express";
import { AppException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";
import { ApiResponse } from "../utils/response";
import { logger } from "../utils/logger";
import { ConfigService } from "../config/env";

export function globalErrorHandler(
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const config = ConfigService.getInstance();
  const requestId = (req.headers["x-request-id"] as string) || (req as any).id || "req_unknown";

  // 1. Handle Known AppException instances
  if (err instanceof AppException) {
    logger.warn(`AppException [${err.code}]: ${err.message}`, {
      requestId,
      status: err.status,
      path: req.path,
      method: req.method,
      ip: req.ip
    });

    ApiResponse.error(
      res,
      err.message,
      err.code,
      err.status,
      err.errors,
      err.meta
    );
    return;
  }

  // 2. Handle PostgreSQL / Drizzle Database Errors
  if (err.code || err.routine) {
    let status = 500;
    let code: string = ErrorCatalog.DATABASE_ERROR.code;
    let message = "A database constraint violation occurred.";

    // Duplicate key / Unique constraint violation (23505)
    if (err.code === "23505") {
      status = 409;
      code = "DUPLICATE_RESOURCE";
      message = "A record with these details already exists.";
    } 
    // Foreign key constraint violation (23503)
    else if (err.code === "23503") {
      status = 422;
      code = "FOREIGN_KEY_VIOLATION";
      message = "Referenced resource does not exist.";
    }

    logger.error(`Database Error [${err.code}]: ${err.message}`, {
      requestId,
      path: req.path,
      stack: err.stack
    });

    ApiResponse.error(res, message, code, status);
    return;
  }

  // 3. Handle Generic / Unhandled Exceptions
  logger.error(`Unhandled Global Exception: ${err.message || err}`, {
    requestId,
    path: req.path,
    method: req.method,
    stack: err.stack
  });

  const message = config.nodeEnv === "production" 
    ? "An internal server error occurred." 
    : err.message || "Internal Server Error";

  ApiResponse.error(
    res,
    message,
    ErrorCatalog.INTERNAL_SERVER_ERROR.code,
    500,
    config.nodeEnv !== "production" ? [{ stack: err.stack }] : []
  );
}
