import { Request, Response, NextFunction } from "express";
import client from "prom-client";

export class MetricsService {
  private static instance: MetricsService;
  public registry: client.Registry;

  // Prometheus Metrics
  public httpRequestTotal: client.Counter<string>;
  public httpRequestDurationSeconds: client.Histogram<string>;
  public authAttemptsTotal: client.Counter<string>;
  public dbQueriesTotal: client.Counter<string>;
  public dbQueryDurationSeconds: client.Histogram<string>;
  public activeSocketConnections: client.Gauge<string>;

  private constructor() {
    this.registry = new client.Registry();

    // Enable default process metrics (CPU, Memory, Event Loop Lag, Handles)
    client.collectDefaultMetrics({ register: this.registry, prefix: "hrms_" });

    this.httpRequestTotal = new client.Counter({
      name: "hrms_http_requests_total",
      help: "Total number of HTTP requests processed",
      labelNames: ["method", "route", "status_code"],
      registers: [this.registry]
    });

    this.httpRequestDurationSeconds = new client.Histogram({
      name: "hrms_http_request_duration_seconds",
      help: "HTTP request latency in seconds",
      labelNames: ["method", "route", "status_code"],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry]
    });

    this.authAttemptsTotal = new client.Counter({
      name: "hrms_auth_attempts_total",
      help: "Total count of authentication attempts",
      labelNames: ["status"],
      registers: [this.registry]
    });

    this.dbQueriesTotal = new client.Counter({
      name: "hrms_db_queries_total",
      help: "Total database queries executed",
      labelNames: ["operation", "status"],
      registers: [this.registry]
    });

    this.dbQueryDurationSeconds = new client.Histogram({
      name: "hrms_db_query_duration_seconds",
      help: "Database query latency in seconds",
      labelNames: ["operation"],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.25, 0.5, 1, 2],
      registers: [this.registry]
    });

    this.activeSocketConnections = new client.Gauge({
      name: "hrms_active_socket_connections",
      help: "Current active WebSocket client connections",
      registers: [this.registry]
    });
  }

  public static getInstance(): MetricsService {
    if (!MetricsService.instance) {
      MetricsService.instance = new MetricsService();
    }
    return MetricsService.instance;
  }

  /**
   * Express middleware to measure HTTP request throughput and latency.
   */
  public metricsMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    const start = process.hrtime();

    res.on("finish", () => {
      const diff = process.hrtime(start);
      const durationInSeconds = diff[0] + diff[1] / 1e9;
      const route = req.route ? req.route.path : req.path;
      const statusCode = res.statusCode.toString();

      this.httpRequestTotal.inc({ method: req.method, route, status_code: statusCode });
      this.httpRequestDurationSeconds.observe({ method: req.method, route, status_code: statusCode }, durationInSeconds);
    });

    next();
  };

  /**
   * Returns Prometheus exposition text output for GET /metrics endpoint.
   */
  public async getMetricsText(): Promise<string> {
    return await this.registry.metrics();
  }

  /**
   * Returns Content-Type header for Prometheus response.
   */
  public getContentType(): string {
    return this.registry.contentType;
  }
}

export const metricsService = MetricsService.getInstance();
