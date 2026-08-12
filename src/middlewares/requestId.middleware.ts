import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";

export interface RequestWithId extends Request {
  id?: string;
}

/**
 * Attaches a unique Request ID (UUID v4) to every incoming request.
 * Propagates existing X-Request-ID headers if passed by upstream proxies/gateways.
 */
export function requestIdMiddleware(req: RequestWithId, res: Response, next: NextFunction): void {
  const existingId = req.headers["x-request-id"] as string;
  const requestId = existingId || `req_${uuidv4().replace(/-/g, "").substring(0, 16)}`;
  
  req.id = requestId;
  req.headers["x-request-id"] = requestId;
  res.setHeader("X-Request-ID", requestId);
  
  next();
}
