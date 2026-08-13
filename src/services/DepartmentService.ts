import { DepartmentRepository } from "../repositories/DepartmentRepository";

const SHORT_NAME_REGEX = /^[A-Z0-9]{2,10}$/;

export class DepartmentService {
  private departmentRepo: DepartmentRepository;

  constructor(departmentRepo = new DepartmentRepository()) {
    this.departmentRepo = departmentRepo;
  }

  public async getAllDepartments(tenantId: string = "default_tenant") {
    return await this.departmentRepo.findAll(tenantId);
  }

  public async getMainDepartments(tenantId: string = "default_tenant") {
    return await this.departmentRepo.findMainDepartments(tenantId);
  }

  public async getSubDepartments(parentDeptId: number, tenantId: string = "default_tenant") {
    const parent = await this.departmentRepo.findById(parentDeptId, tenantId);
    if (!parent) {
      throw new Error(`Parent Department with ID ${parentDeptId} not found`);
    }
    return await this.departmentRepo.findSubDepartments(parentDeptId, tenantId);
  }

  public async createMainDepartment(data: { name: string; shortName: string }, tenantId: string = "default_tenant") {
    const name = data.name ? data.name.trim() : "";
    const shortName = data.shortName ? data.shortName.trim().toUpperCase() : "";

    if (!name) {
      throw new Error("Department name is required");
    }
    if (!shortName) {
      throw new Error("Main Department short name is required");
    }
    if (!SHORT_NAME_REGEX.test(shortName)) {
      throw new Error("Short name must be 2 to 10 alphanumeric characters (e.g. HR, FIN, IT)");
    }

    // Check duplicate shortName within tenant
    const existing = await this.departmentRepo.findByShortName(shortName, tenantId);
    if (existing) {
      throw new Error(`A department with short code '${shortName}' already exists`);
    }

    return await this.departmentRepo.create({
      tenantId,
      name,
      shortName,
      parentDepartmentId: null,
      status: "Active"
    });
  }

  public async createSubDepartment(data: { name: string; parentDepartmentId: number; shortName?: string }, tenantId: string = "default_tenant") {
    const name = data.name ? data.name.trim() : "";
    const parentDeptId = Number(data.parentDepartmentId);

    if (!name) {
      throw new Error("Sub-department name is required");
    }
    if (!parentDeptId || isNaN(parentDeptId)) {
      throw new Error("Parent department ID is required for sub-departments");
    }

    // Verify parent department exists in tenant and is a main department
    const parent = await this.departmentRepo.findById(parentDeptId, tenantId);
    if (!parent) {
      throw new Error(`Parent department with ID ${parentDeptId} not found in this organization`);
    }
    if (parent.parentDepartmentId) {
      throw new Error("Sub-departments cannot be nested under another sub-department");
    }

    let subShortName: string | null = null;
    if (data.shortName && data.shortName.trim()) {
      subShortName = data.shortName.trim().toUpperCase();
      if (!SHORT_NAME_REGEX.test(subShortName)) {
        throw new Error("Sub-department short name must be 2 to 10 alphanumeric characters");
      }
    }

    return await this.departmentRepo.create({
      tenantId,
      name,
      shortName: subShortName,
      parentDepartmentId: parentDeptId,
      status: "Active"
    });
  }

  public async updateDepartment(id: number, data: { name?: string; shortName?: string; status?: string }, tenantId: string = "default_tenant") {
    const existing = await this.departmentRepo.findById(id, tenantId);
    if (!existing) {
      throw new Error(`Department with ID ${id} not found`);
    }

    const updatePayload: any = {};
    if (data.name !== undefined) {
      updatePayload.name = data.name.trim();
    }
    if (data.status !== undefined) {
      if (!["Active", "Inactive"].includes(data.status)) {
        throw new Error("Status must be 'Active' or 'Inactive'");
      }
      updatePayload.status = data.status;
    }

    if (data.shortName !== undefined && !existing.parentDepartmentId) {
      const newShortName = data.shortName.trim().toUpperCase();
      if (newShortName !== existing.shortName) {
        if (!SHORT_NAME_REGEX.test(newShortName)) {
          throw new Error("Short name must be 2 to 10 alphanumeric characters");
        }

        // Check if employees depend on this department short code
        const empCount = await this.departmentRepo.countEmployeesInDepartment(id);
        if (empCount > 0) {
          throw new Error(`Cannot modify short code for department '${existing.name}' because ${empCount} employee(s) are already assigned to it.`);
        }

        const duplicate = await this.departmentRepo.findByShortName(newShortName, tenantId);
        if (duplicate && duplicate.id !== id) {
          throw new Error(`Department short code '${newShortName}' is already in use`);
        }
        updatePayload.shortName = newShortName;
      }
    }

    return await this.departmentRepo.update(id, tenantId, updatePayload);
  }
}
