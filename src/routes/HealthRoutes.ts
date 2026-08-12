import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { HealthController } from "../controllers/HealthController";
import { AuthMiddleware } from "../middlewares/auth.middleware";

export class HealthRoutes implements IRoute {
  public path = "/api/health";
  public router = Router();
  private healthController: HealthController;

  constructor(healthController = new HealthController()) {
    this.healthController = healthController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Standard /api/health paths
    this.router.get(`${this.path}`, this.healthController.getHealth);
    this.router.get(`${this.path}/live`, this.healthController.getLiveness);
    this.router.get(`${this.path}/ready`, this.healthController.getReadiness);
    this.router.get(`${this.path}/metrics`, AuthMiddleware.authenticate, AuthMiddleware.requireAnyPermission("security.audit", "monitoring.metrics.read"), this.healthController.getMetrics);

    // Standard root paths for Kubernetes / Prometheus scrapers
    this.router.get("/health", this.healthController.getHealth);
    this.router.get("/live", this.healthController.getLiveness);
    this.router.get("/ready", this.healthController.getReadiness);
    this.router.get("/metrics", AuthMiddleware.authenticate, AuthMiddleware.requireAnyPermission("security.audit", "monitoring.metrics.read"), this.healthController.getMetrics);
  }
}
