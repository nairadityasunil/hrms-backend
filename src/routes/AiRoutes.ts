import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { AiController } from "../controllers/AiController";
import { validateBody } from "../middlewares/validation.middleware";
import { ScanDocumentSchema } from "../validators/ai.validator";
import { AuthMiddleware } from "../middlewares/auth.middleware";


export class AiRoutes implements IRoute {
  public path = "/api/ai";
  public router = Router();
  private aiController: AiController;

  constructor(aiController = new AiController()) {
    this.aiController = aiController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.post(
      `${this.path}/scan-document`,
      AuthMiddleware.authenticate,
      AuthMiddleware.requireAnyPermission("ai.document.scan", "employee.personal.read", "ats.manage"),
      validateBody(ScanDocumentSchema),
      this.aiController.scanDocument
    );
  }
}
