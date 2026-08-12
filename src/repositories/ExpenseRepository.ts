import { BaseRepository } from "./BaseRepository";
import { expenseClaims } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class ExpenseRepository extends BaseRepository {
  public async findAll(filters: { tenantId: string; empId?: number; limit?: number; offset?: number }) {
    try {
      const conditions: any[] = [eq(expenseClaims.tenantId, filters.tenantId)];
      if (filters.empId) conditions.push(eq(expenseClaims.empId, filters.empId));
      return await this.db
        .select()
        .from(expenseClaims)
        .where(and(...conditions))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("ExpenseRepository.findAll error:", error);
      throw error;
    }
  }

  public async findByEmpId(tenantId: string, empId: number) {
    try {
      const rows = await this.db
        .select()
        .from(expenseClaims)
        .where(and(eq(expenseClaims.tenantId, tenantId), eq(expenseClaims.empId, empId)));
      return rows;
    } catch (error) {
      console.error("ExpenseRepository.findByEmpId error:", error);
      throw error;
    }
  }

  public async create(data: any) {
    try {
      const result = await this.db.insert(expenseClaims).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("ExpenseRepository.create error:", error);
      throw error;
    }
  }

  public async findById(id: string, tenantId: string) {
    try {
      const rows = await this.db
        .select()
        .from(expenseClaims)
        .where(and(eq(expenseClaims.id, id), eq(expenseClaims.tenantId, tenantId)));
      return rows[0] || null;
    } catch (error) {
      console.error("ExpenseRepository.findById error:", error);
      throw error;
    }
  }

  public async updateStatus(id: string, status: string, tenantId: string) {
    try {
      const existing = await this.findById(id, tenantId);
      if (!existing) return null;
      const result = await this.db
        .update(expenseClaims)
        .set({ status })
        .where(eq(expenseClaims.id, id))
        .returning();
      return result[0];
    } catch (error) {
      console.error("ExpenseRepository.updateStatus error:", error);
      throw error;
    }
  }
}
