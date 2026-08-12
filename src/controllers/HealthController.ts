import { Request, Response } from "express";
import { DatabaseService } from "../db/index";
import { sql } from "drizzle-orm";
import { metricsService } from "../metrics/metrics.service";
import { shutdownManager } from "../utils/shutdown";

export class HealthController {
  /**
   * GET /metrics - Prometheus Exposition Endpoint
   */
  public getMetrics = async (req: Request, res: Response) => {
    res.setHeader("Content-Type", metricsService.getContentType());
    const metricsText = await metricsService.getMetricsText();
    res.send(metricsText);
  };

  /**
   * GET /live - Kubernetes Liveness Probe
   */
  public getLiveness = (req: Request, res: Response) => {
    return res.status(200).json({
      status: "alive",
      timestamp: new Date().toISOString()
    });
  };

  /**
   * GET /ready - Kubernetes Readiness Probe
   */
  public getReadiness = async (req: Request, res: Response) => {
    if (shutdownManager.isDraining()) {
      return res.status(503).json({
        status: "unhealthy",
        reason: "Server is draining active connections for graceful shutdown"
      });
    }

    try {
      const db = DatabaseService.getInstance().getDb();
      await db.execute(sql`SELECT 1`);
      return res.status(200).json({
        status: "ready",
        timestamp: new Date().toISOString()
      });
    } catch (error: any) {
      return res.status(503).json({
        status: "unhealthy",
        reason: "Database connection failed",
        error: error.message
      });
    }
  };

  /**
   * GET /health - Deep System Component Health Report
   */
  public getHealth = async (req: Request, res: Response) => {
    let dbStatus = "healthy";
    let dbLatencyMs = 0;

    const dbStart = Date.now();
    try {
      const db = DatabaseService.getInstance().getDb();
      await db.execute(sql`SELECT 1`);
      dbLatencyMs = Date.now() - dbStart;
    } catch (err) {
      dbStatus = "unhealthy";
    }

    const memoryUsage = process.memoryUsage();
    const heapUsedMb = Math.round((memoryUsage.heapUsed / 1024 / 1024) * 100) / 100;
    const heapTotalMb = Math.round((memoryUsage.heapTotal / 1024 / 1024) * 100) / 100;

    const isHealthy = dbStatus === "healthy" && !shutdownManager.isDraining();

    return res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? "healthy" : "degraded",
      service: "hrms-enterprise-backend",
      version: "1.0.0",
      environment: process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      checks: {
        database: { status: dbStatus, latencyMs: dbLatencyMs },
        memory: { status: heapUsedMb < 500 ? "healthy" : "warn", heapUsedMb, heapTotalMb },
        server: { status: shutdownManager.isDraining() ? "draining" : "active" }
      }
    });
  };
}
