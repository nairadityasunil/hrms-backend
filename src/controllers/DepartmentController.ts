import { Request, Response } from "express";
import { DepartmentService } from "../services/DepartmentService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";

export class DepartmentController {
  private departmentService: DepartmentService;

  constructor(departmentService = new DepartmentService()) {
    this.departmentService = departmentService;
  }

  public getDepartments = catchAsync(async (req: Request, res: Response) => {
    const tenantId = (req as AuthenticatedRequest).user?.tenantId || "default_tenant";
    const depts = await this.departmentService.getAllDepartments(tenantId);
    return ApiResponse.success(res, depts, "Departments retrieved successfully", "DEPARTMENTS_FETCHED");
  });

  public getMainDepartments = catchAsync(async (req: Request, res: Response) => {
    const tenantId = (req as AuthenticatedRequest).user?.tenantId || "default_tenant";
    const mainDepts = await this.departmentService.getMainDepartments(tenantId);
    return ApiResponse.success(res, mainDepts, "Main departments retrieved", "MAIN_DEPARTMENTS_FETCHED");
  });

  public getSubDepartments = catchAsync(async (req: Request, res: Response) => {
    const tenantId = (req as AuthenticatedRequest).user?.tenantId || "default_tenant";
    const parentDeptId = Number(req.params.parentId);
    const subDepts = await this.departmentService.getSubDepartments(parentDeptId, tenantId);
    return ApiResponse.success(res, subDepts, "Sub-departments retrieved", "SUB_DEPARTMENTS_FETCHED");
  });

  public createDepartment = catchAsync(async (req: Request, res: Response) => {
    const tenantId = (req as AuthenticatedRequest).user?.tenantId || "default_tenant";
    const { name, shortName, parentDepartmentId } = req.body;

    let created: any;
    if (parentDepartmentId) {
      created = await this.departmentService.createSubDepartment(
        { name, parentDepartmentId: Number(parentDepartmentId), shortName },
        tenantId
      );
    } else {
      created = await this.departmentService.createMainDepartment(
        { name, shortName },
        tenantId
      );
    }

    return ApiResponse.created(res, created, "Department created successfully", "DEPARTMENT_CREATED");
  });

  public updateDepartment = catchAsync(async (req: Request, res: Response) => {
    const tenantId = (req as AuthenticatedRequest).user?.tenantId || "default_tenant";
    const id = Number(req.params.id);
    const updated = await this.departmentService.updateDepartment(id, req.body, tenantId);
    return ApiResponse.success(res, updated, "Department updated successfully", "DEPARTMENT_UPDATED");
  });
}
