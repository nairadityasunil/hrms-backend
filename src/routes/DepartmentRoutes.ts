import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { DepartmentController } from "../controllers/DepartmentController";
import { AuthMiddleware } from "../middlewares/auth.middleware";

export class DepartmentRoutes implements IRoute {
  public path = "/api/departments";
  public router = Router();
  private departmentController: DepartmentController;

  constructor(departmentController = new DepartmentController()) {
    this.departmentController = departmentController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    // Reading departments is available to authenticated users
    this.router.get(`${this.path}`, AuthMiddleware.authenticate, this.departmentController.getDepartments);
    this.router.get(`${this.path}/main`, AuthMiddleware.authenticate, this.departmentController.getMainDepartments);
    this.router.get(`${this.path}/:parentId/sub`, AuthMiddleware.authenticate, this.departmentController.getSubDepartments);

    // Creating & updating departments requires Super Admin / Admin access
    this.router.post(`${this.path}`, AuthMiddleware.authenticate, AuthMiddleware.requireAdmin, this.departmentController.createDepartment);
    this.router.put(`${this.path}/:id`, AuthMiddleware.authenticate, AuthMiddleware.requireAdmin, this.departmentController.updateDepartment);
  }
}
