import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { LeaveController } from "../controllers/LeaveController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateParams } from "../middlewares/validation.middleware";
import { ApplyLeaveSchema, UpdateLeaveStatusSchema } from "../validators/leave.validator";
import { StringIdParamSchema } from "../validators/common.validator";


export class LeaveRoutes implements IRoute {
  public path = "/api/leave";
  public router = Router();
  private leaveController: LeaveController;

  constructor(leaveController = new LeaveController()) {
    this.leaveController = leaveController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}/requests`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("leave.read"), this.leaveController.getLeaveRequests);
    this.router.post(`${this.path}/apply`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("leave.apply"), validateBody(ApplyLeaveSchema), this.leaveController.applyLeave);
    this.router.put(`${this.path}/requests/:id/status`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("leave.approve"), validateParams(StringIdParamSchema), validateBody(UpdateLeaveStatusSchema), this.leaveController.updateLeaveStatus);
  }
}


