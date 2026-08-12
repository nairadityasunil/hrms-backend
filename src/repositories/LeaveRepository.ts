import { BaseRepository } from "./BaseRepository";
import { leaveRequests } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class LeaveRepository extends BaseRepository {
  public async findAll(filters: { tenantId: string; empId?: number; limit?: number; offset?: number }) {
    try {
      const conditions: any[] = [eq(leaveRequests.tenantId, filters.tenantId)];
      if (filters.empId) conditions.push(eq(leaveRequests.empId, filters.empId));
      return await this.db
        .select()
        .from(leaveRequests)
        .where(and(...conditions))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("LeaveRepository.findAll error:", error);
      throw error;
    }
  }

  public async findById(id: string, tenantId: string) {
    try {
      const result = await this.db
        .select()
        .from(leaveRequests)
        .where(and(eq(leaveRequests.id, id), eq(leaveRequests.tenantId, tenantId)));
      return result[0] || null;
    } catch (error) {
      console.error("LeaveRepository.findById error:", error);
      throw error;
    }
  }

  public async create(data: any) {
    try {
      const result = await this.db.insert(leaveRequests).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("LeaveRepository.create error:", error);
      throw error;
    }
  }

  public async updateStatus(id: string, status: string, tenantId: string) {
    try {
      const existing = await this.findById(id, tenantId);
      if (!existing) return null;
      const result = await this.db
        .update(leaveRequests)
        .set({ status })
        .where(eq(leaveRequests.id, id))
        .returning();
      return result[0];
    } catch (error) {
      console.error("LeaveRepository.updateStatus error:", error);
      throw error;
    }
  }
}
