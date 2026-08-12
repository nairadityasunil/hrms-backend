import { Request, Response } from "express";
import { EmployeeService } from "../services/EmployeeService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { EmployeeSerializer } from "../serializers/EmployeeSerializer";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { NotFoundException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";
import { logger } from "../utils/logger";

export class EmployeeController {
  private employeeService: EmployeeService;

  constructor(employeeService = new EmployeeService()) {
    this.employeeService = employeeService;
  }

  public getEmployees = catchAsync(async (req: Request, res: Response) => {
    const { dept, status, location, search, shift } = req.query;
    logger.info(`Fetching employee records with filters: ${JSON.stringify(req.query)}`);

    const rawEmployees = await this.employeeService.getAllEmployees({
      dept: dept as string,
      status: status as string,
      location: location as string,
      search: search as string,
      shift: shift as string
    });

    const cleanEmployees = EmployeeSerializer.serializeMany(rawEmployees, (req as AuthenticatedRequest).user!);
    return ApiResponse.success(res, cleanEmployees, "Employee records fetched successfully", "EMPLOYEES_FETCHED");
  });

  public getEmployeeById = catchAsync(async (req: Request, res: Response) => {
    logger.info(`Fetching employee by ID: ${req.params.id}`);
    const rawEmployee = await this.employeeService.getEmployeeById(req.params.id);
    if (!rawEmployee) {
      throw new NotFoundException(ErrorCatalog.EMPLOYEE_NOT_FOUND);
    }
    const cleanEmployee = EmployeeSerializer.serialize(rawEmployee, (req as AuthenticatedRequest).user!);
    return ApiResponse.success(res, cleanEmployee, "Employee profile retrieved", "EMPLOYEE_FETCHED");
  });

  public createEmployee = catchAsync(async (req: Request, res: Response) => {
    logger.info(`Creating new employee record for email: ${req.body.email}`);
    const created = await this.employeeService.createEmployee(req.body);
    const cleanEmployee = EmployeeSerializer.serialize(created, (req as AuthenticatedRequest).user!);
    return ApiResponse.created(res, cleanEmployee, "Employee registered successfully", "EMPLOYEE_CREATED");
  });

  public updateEmployee = catchAsync(async (req: Request, res: Response) => {
    logger.info(`Updating employee record ID: ${req.params.id}`);
    const updated = await this.employeeService.updateEmployee(req.params.id, req.body);
    const cleanEmployee = EmployeeSerializer.serialize(updated, (req as AuthenticatedRequest).user!);
    return ApiResponse.success(res, cleanEmployee, "Employee updated successfully", "EMPLOYEE_UPDATED");
  });

  public deleteEmployee = catchAsync(async (req: Request, res: Response) => {
    logger.warn(`Archiving/Deleting employee record ID: ${req.params.id}`);
    const deleted = await this.employeeService.deleteEmployee(req.params.id);
    const cleanEmployee = EmployeeSerializer.serialize(deleted, (req as AuthenticatedRequest).user!);
    return ApiResponse.success(res, cleanEmployee, "Employee record archived/deleted", "EMPLOYEE_DELETED");
  });
}

