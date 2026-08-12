import { BaseRepository } from "./BaseRepository";
import { notifications } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class NotificationRepository extends BaseRepository {
  public async findAll(filters: { tenantId: string; limit?: number; offset?: number }) {
    try {
      return await this.db
        .select()
        .from(notifications)
        .where(eq(notifications.tenantId, filters.tenantId))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("NotificationRepository.findAll error:", error);
      throw error;
    }
  }

  public async create(data: any) {
    try {
      const result = await this.db.insert(notifications).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("NotificationRepository.create error:", error);
      throw error;
    }
  }

  public async markAsRead(id: string, tenantId: string) {
    try {
      const result = await this.db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.id, id), eq(notifications.tenantId, tenantId)))
        .returning();
      return result[0];
    } catch (error) {
      console.error("NotificationRepository.markAsRead error:", error);
      throw error;
    }
  }
}
