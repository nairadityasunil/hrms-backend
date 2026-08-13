import { BaseRepository } from "./BaseRepository";
import { departments, employees } from "../db/schema";
import { eq, and, isNull, count } from "drizzle-orm";

export class DepartmentRepository extends BaseRepository {
  public async findAll(tenantId: string = "default_tenant") {
    try {
      const allDepts = await this.db
        .select()
        .from(departments)
        .where(eq(departments.tenantId, tenantId));
      
      const mainDepts = allDepts.filter(d => !d.parentDepartmentId);
      const subDepts = allDepts.filter(d => !!d.parentDepartmentId);

      return mainDepts.map(main => ({
        ...main,
        subDepartments: subDepts.filter(sub => sub.parentDepartmentId === main.id)
      }));
    } catch (error) {
      console.error("DepartmentRepository.findAll error:", error);
      throw error;
    }
  }

  public async findMainDepartments(tenantId: string = "default_tenant") {
    try {
      return await this.db
        .select()
        .from(departments)
        .where(and(eq(departments.tenantId, tenantId), isNull(departments.parentDepartmentId)));
    } catch (error) {
      console.error("DepartmentRepository.findMainDepartments error:", error);
      throw error;
    }
  }

  public async findSubDepartments(parentDepartmentId: number, tenantId: string = "default_tenant") {
    try {
      return await this.db
        .select()
        .from(departments)
        .where(and(eq(departments.tenantId, tenantId), eq(departments.parentDepartmentId, parentDepartmentId)));
    } catch (error) {
      console.error("DepartmentRepository.findSubDepartments error:", error);
      throw error;
    }
  }

  public async findById(id: number, tenantId: string = "default_tenant") {
    try {
      const res = await this.db
        .select()
        .from(departments)
        .where(and(eq(departments.id, id), eq(departments.tenantId, tenantId)));
      return res[0] || null;
    } catch (error) {
      console.error("DepartmentRepository.findById error:", error);
      throw error;
    }
  }

  public async findByShortName(shortName: string, tenantId: string = "default_tenant") {
    try {
      const res = await this.db
        .select()
        .from(departments)
        .where(and(eq(departments.shortName, shortName.toUpperCase()), eq(departments.tenantId, tenantId)));
      return res[0] || null;
    } catch (error) {
      console.error("DepartmentRepository.findByShortName error:", error);
      throw error;
    }
  }

  public async create(data: any) {
    try {
      const res = await this.db.insert(departments).values(data).returning();
      return res[0];
    } catch (error) {
      console.error("DepartmentRepository.create error:", error);
      throw error;
    }
  }

  public async update(id: number, tenantId: string, data: any) {
    try {
      const res = await this.db
        .update(departments)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(departments.id, id), eq(departments.tenantId, tenantId)))
        .returning();
      return res[0];
    } catch (error) {
      console.error("DepartmentRepository.update error:", error);
      throw error;
    }
  }

  public async countEmployeesInDepartment(departmentId: number) {
    try {
      const res = await this.db
        .select({ value: count() })
        .from(employees)
        .where(eq(employees.departmentId, departmentId));
      return res[0]?.value || 0;
    } catch (error) {
      console.error("DepartmentRepository.countEmployeesInDepartment error:", error);
      throw error;
    }
  }
}
