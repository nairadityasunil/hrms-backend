import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { EmployeeController } from "../controllers/EmployeeController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { authorize } from "../middlewares/policy.middleware";
import { validateBody, validateQuery, validateParams } from "../middlewares/validation.middleware";
import { CreateEmployeeSchema, UpdateEmployeeSchema, EmployeeQuerySchema } from "../validators/employee.validator";
import { StringIdParamSchema } from "../validators/common.validator";


export class EmployeeRoutes implements IRoute {
  public path = "/api/employees";
  public router = Router();
  private employeeController: EmployeeController;

  constructor(employeeController = new EmployeeController()) {
    this.employeeController = employeeController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, AuthMiddleware.authenticate, authorize("employee.read", "Employee"), validateQuery(EmployeeQuerySchema), this.employeeController.getEmployees);
    this.router.get(`${this.path}/:id`, AuthMiddleware.authenticate, authorize("employee.read", "Employee"), validateParams(StringIdParamSchema), this.employeeController.getEmployeeById);
    this.router.post(`${this.path}`, AuthMiddleware.authenticate, authorize("employee.create", "Employee"), validateBody(CreateEmployeeSchema), this.employeeController.createEmployee);
    this.router.put(`${this.path}/:id`, AuthMiddleware.authenticate, authorize("employee.update", "Employee"), validateParams(StringIdParamSchema), validateBody(UpdateEmployeeSchema), this.employeeController.updateEmployee);
    this.router.delete(`${this.path}/:id`, AuthMiddleware.authenticate, authorize("employee.delete", "Employee"), validateParams(StringIdParamSchema), this.employeeController.deleteEmployee);
  }
}



