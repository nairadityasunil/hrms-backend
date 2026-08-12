import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { AtsController } from "../controllers/AtsController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateParams } from "../middlewares/validation.middleware";
import { CreateCandidateSchema, UpdateCandidateSchema, CreateJobRequisitionSchema } from "../validators/ats.validator";
import { StringIdParamSchema } from "../validators/common.validator";


export class AtsRoutes implements IRoute {
  public path = "/api/ats";
  public router = Router();
  private atsController: AtsController;

  constructor(atsController = new AtsController()) {
    this.atsController = atsController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}/candidates`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("ats.read"), this.atsController.getCandidates);
    this.router.get(`${this.path}/candidates/:id`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("ats.read"), validateParams(StringIdParamSchema), this.atsController.getCandidateById);
    this.router.post(`${this.path}/candidates`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("ats.manage"), validateBody(CreateCandidateSchema), this.atsController.createCandidate);
    this.router.put(`${this.path}/candidates/:id`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("ats.manage"), validateParams(StringIdParamSchema), validateBody(UpdateCandidateSchema), this.atsController.updateCandidate);
    this.router.get(`${this.path}/job-requisitions`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("ats.read"), this.atsController.getJobRequisitions);
    this.router.post(`${this.path}/job-requisitions`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("ats.manage"), validateBody(CreateJobRequisitionSchema), this.atsController.createJobRequisition);
  }
}


