import { Request, Response, NextFunction } from "express";
import { v4 as uuidv4 } from "uuid";

export interface TraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
}

export interface TracedRequest extends Request {
  traceContext?: TraceContext;
}

export class TracingService {
  private static instance: TracingService;

  private constructor() {}

  public static getInstance(): TracingService {
    if (!TracingService.instance) {
      TracingService.instance = new TracingService();
    }
    return TracingService.instance;
  }

  /**
   * Generates a 32-character hex trace ID.
   */
  public generateTraceId(): string {
    return uuidv4().replace(/-/g, "");
  }

  /**
   * Generates a 16-character hex span ID.
   */
  public generateSpanId(): string {
    return uuidv4().replace(/-/g, "").substring(0, 16);
  }

  /**
   * Middleware that parses or creates W3C Trace Context (traceparent header).
   * Format: 00-{traceId}-{spanId}-{flags}
   */
  public traceMiddleware = (req: TracedRequest, res: Response, next: NextFunction): void => {
    const traceparent = req.headers["traceparent"] as string;
    let traceId: string;
    let parentSpanId: string | undefined;

    if (traceparent && traceparent.startsWith("00-")) {
      const parts = traceparent.split("-");
      if (parts.length >= 3) {
        traceId = parts[1];
        parentSpanId = parts[2];
      } else {
        traceId = this.generateTraceId();
      }
    } else {
      traceId = this.generateTraceId();
    }

    const spanId = this.generateSpanId();

    req.traceContext = {
      traceId,
      spanId,
      parentSpanId
    };

    // Propagate W3C traceparent back in HTTP response headers
    res.setHeader("traceparent", `00-${traceId}-${spanId}-01`);
    res.setHeader("X-Trace-ID", traceId);

    next();
  };
}

export const tracer = TracingService.getInstance();
