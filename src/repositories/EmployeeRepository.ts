import { BaseRepository } from "./BaseRepository";
import { employees } from "../db/schema";
import { eq, like, or, and } from "drizzle-orm";

export class EmployeeRepository extends BaseRepository {
  public async findAll(filters?: { dept?: string; status?: string; location?: string; search?: string; shift?: string }) {
    try {
      const conditions: any[] = [];
      if (filters?.dept && filters.dept !== "All") {
        conditions.push(eq(employees.dept, filters.dept));
      }
      if (filters?.status && filters.status !== "All") {
        conditions.push(eq(employees.status, filters.status));
      }
      if (filters?.location && filters.location !== "All") {
        conditions.push(eq(employees.location, filters.location));
      }
      if (filters?.shift && filters.shift !== "All") {
        conditions.push(eq(employees.shift, filters.shift));
      }
      if (filters?.search) {
        const query = `%${filters.search}%`;
        conditions.push(
          or(
            like(employees.name, query),
            like(employees.empId, query),
            like(employees.email, query)
          )
        );
      }

      if (conditions.length > 0) {
        return await this.db.select().from(employees).where(and(...conditions));
      }
      return await this.db.select().from(employees);
    } catch (error) {
      console.error("EmployeeRepository.findAll error:", error);
      throw error;
    }
  }

  public async findById(id: number) {
    try {
      const result = await this.db.select().from(employees).where(eq(employees.id, id));
      return result[0] || null;
    } catch (error) {
      console.error("EmployeeRepository.findById error:", error);
      throw error;
    }
  }

  public async findByEmpId(empId: string) {
    try {
      const result = await this.db.select().from(employees).where(eq(employees.empId, empId));
      return result[0] || null;
    } catch (error) {
      console.error("EmployeeRepository.findByEmpId error:", error);
      throw error;
    }
  }

  public async create(data: any) {
    try {
      const result = await this.db.insert(employees).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("EmployeeRepository.create error:", error);
      throw error;
    }
  }

  public async update(id: number, data: any) {
    try {
      const result = await this.db
        .update(employees)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(employees.id, id))
        .returning();
      return result[0];
    } catch (error) {
      console.error("EmployeeRepository.update error:", error);
      throw error;
    }
  }

  public async delete(id: number) {
    try {
      const result = await this.db.delete(employees).where(eq(employees.id, id)).returning();
      return result[0];
    } catch (error) {
      console.error("EmployeeRepository.delete error:", error);
      throw error;
    }
  }
}
