import { BaseRepository } from "./BaseRepository";
import { attendance } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class AttendanceRepository extends BaseRepository {
  public async findAll(filters: { tenantId: string; empId?: number; date?: string; limit?: number; offset?: number }) {
    try {
      const conditions: any[] = [eq(attendance.tenantId, filters.tenantId)];
      if (filters?.empId) {
        conditions.push(eq(attendance.empId, filters.empId));
      }
      if (filters?.date) {
        conditions.push(eq(attendance.date, filters.date));
      }

      return await this.db
        .select()
        .from(attendance)
        .where(and(...conditions))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("AttendanceRepository.findAll error:", error);
      throw error;
    }
  }

  public async findTodayRecord(tenantId: string, empId: number, date: string) {
    try {
      const result = await this.db
        .select()
        .from(attendance)
        .where(and(eq(attendance.tenantId, tenantId), eq(attendance.empId, empId), eq(attendance.date, date)));
      return result[0] || null;
    } catch (error) {
      console.error("AttendanceRepository.findTodayRecord error:", error);
      throw error;
    }
  }

  public async create(data: any) {
    try {
      const result = await this.db.insert(attendance).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("AttendanceRepository.create error:", error);
      throw error;
    }
  }

  public async update(id: string, data: any) {
    try {
      const result = await this.db.update(attendance).set(data).where(eq(attendance.id, id)).returning();
      return result[0];
    } catch (error) {
      console.error("AttendanceRepository.update error:", error);
      throw error;
    }
  }
}
