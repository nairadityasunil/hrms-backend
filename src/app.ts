import express, { Application, Request, Response, NextFunction } from "express";
import http from "http";
import cors from "cors";
import cookieParser from "cookie-parser";
import { IRoute } from "./interfaces/route.interface";
import { DatabaseService } from "./db/index";
import { sql } from "drizzle-orm";
import { logger } from "./utils/logger";
import { requestLogger } from "./middlewares/logging.middleware";
import { SecurityMiddleware } from "./middlewares/security.middleware";
import { sanitizeRequest } from "./middlewares/sanitizer.middleware";
import { requestIdMiddleware } from "./middlewares/requestId.middleware";
import { idempotencyMiddleware } from "./middlewares/idempotency.middleware";
import { globalErrorHandler } from "./middlewares/error.middleware";
import { ChatSocketService } from "./services/ChatSocketService";
import { tracer } from "./tracing/tracer";
import { metricsService } from "./metrics/metrics.service";
import { shutdownManager } from "./utils/shutdown";
import { onboardingSaga } from "./sagas/onboarding.saga";

export class App {
  public app: Application;
  public server: http.Server;
  public port: number | string;

  constructor(routes: IRoute[], port: number | string = process.env.PORT || 5000) {
    this.app = express();
    this.server = http.createServer(this.app);
    this.port = port;

    this.initializeSecurity();
    this.initializeMiddlewares();
    this.initializeRoutes(routes);
    this.initializeErrorHandling();
    this.initializeWebSockets();
    this.initializeEventSagas();
    this.initializeShutdown();
  }

  private initializeSecurity(): void {
    SecurityMiddleware.configure(this.app);
  }

  private initializeMiddlewares(): void {
    this.app.use(requestIdMiddleware);
    this.app.use(tracer.traceMiddleware);
    this.app.use(metricsService.metricsMiddleware);
    this.app.use(cors({
      origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : ["http://localhost:3000", "http://localhost:5173"],
      credentials: true
    }));
    this.app.use(cookieParser());
    this.app.use(express.json({ limit: "25mb" }));
    this.app.use(express.urlencoded({ extended: true, limit: "25mb" }));
    this.app.use(sanitizeRequest);
    this.app.use(idempotencyMiddleware);
    this.app.use(requestLogger);
  }

  private initializeRoutes(routes: IRoute[]): void {
    routes.forEach((route) => {
      if (route.router) {
        this.app.use("/", route.router);
      }
    });
  }

  private initializeErrorHandling(): void {
    this.app.use(globalErrorHandler);
  }

  private initializeWebSockets(): void {
    ChatSocketService.getInstance().initialize(this.server);
  }

  private initializeEventSagas(): void {
    onboardingSaga.initialize();
  }

  private initializeShutdown(): void {
    shutdownManager.register(this.server);
  }

  private async connectDatabase(): Promise<void> {
    try {
      const db = DatabaseService.getInstance().getDb();
      await db.execute(sql`SELECT 1`);
      logger.info("⚡ Supabase PostgreSQL Database Connected Successfully!");
    } catch (error: any) {
      logger.error("❌ Database Connection Warning:", { error: error.message });
    }
  }

  public listen(): void {
    this.server.listen(this.port, async () => {
      logger.info(`🚀 HRMS Enterprise Server running on port ${this.port}`);
      logger.info(`📡 Health Check: http://localhost:${this.port}/api/health`);
      logger.info(`📊 Prometheus Metrics: http://localhost:${this.port}/metrics`);
      await this.connectDatabase();
    });
  }
}
