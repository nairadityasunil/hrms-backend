import { Request, Response, NextFunction } from "express";
import { logger } from "../utils/logger";
import { TracedRequest } from "../tracing/tracer";

const SLOW_REQUEST_THRESHOLD_MS = 1000;

export const requestLogger = (req: TracedRequest, res: Response, next: NextFunction) => {
  const start = Date.now();

  res.on("finish", () => {
    const responseTime = Date.now() - start;
    const { method, originalUrl, ip } = req;
    const { statusCode } = res;
    const userAgent = req.get("user-agent") || "";
    const requestId = (req.headers["x-request-id"] as string) || (req as any).id || "req_unknown";
    const traceId = req.traceContext?.traceId || "";
    const spanId = req.traceContext?.spanId || "";

    const logContext = {
      requestId,
      traceId,
      spanId,
      method,
      url: originalUrl,
      statusCode,
      responseTimeMs: responseTime,
      ip,
      userAgent
    };

    const logMessage = `${method} ${originalUrl} ${statusCode} ${responseTime}ms - IP: ${ip}`;

    if (responseTime > SLOW_REQUEST_THRESHOLD_MS) {
      logger.warn(`🐢 SLOW REQUEST WARNING (${responseTime}ms): ${logMessage}`, logContext);
    } else if (statusCode >= 500) {
      logger.error(logMessage, logContext);
    } else if (statusCode >= 400) {
      logger.warn(logMessage, logContext);
    } else {
      logger.info(logMessage, logContext);
    }
  });

  next();
};
