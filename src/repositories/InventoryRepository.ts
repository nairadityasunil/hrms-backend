import { BaseRepository } from "./BaseRepository";
import { inventoryAssets, inventoryTickets, employees } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class InventoryRepository extends BaseRepository {
  // Assets
  public async findAllAssets(filters: { tenantId: string; assignedTo?: number; limit?: number; offset?: number }) {
    try {
      const conditions: any[] = [eq(inventoryAssets.tenantId, filters.tenantId)];
      if (filters.assignedTo) conditions.push(eq(inventoryAssets.assignedTo, filters.assignedTo));
      return await this.db
        .select()
        .from(inventoryAssets)
        .where(and(...conditions))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("InventoryRepository.findAllAssets error:", error);
      throw error;
    }
  }

  public async findAssetById(id: string, tenantId: string) {
    try {
      const result = await this.db
        .select()
        .from(inventoryAssets)
        .where(and(eq(inventoryAssets.id, id), eq(inventoryAssets.tenantId, tenantId)));
      return result[0] || null;
    } catch (error) {
      console.error("InventoryRepository.findAssetById error:", error);
      throw error;
    }
  }

  public async createAsset(data: any) {
    try {
      const result = await this.db.insert(inventoryAssets).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("InventoryRepository.createAsset error:", error);
      throw error;
    }
  }

  public async employeeExistsInTenant(employeeId: number, tenantId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.id, employeeId), eq(employees.tenantId, tenantId)));
    return rows.length > 0;
  }

  public async updateAssetAssignment(id: string, assignedTo: number | null, assignedBy: string, assignedDate: string, tenantId: string) {
    try {
      const existing = await this.findAssetById(id, tenantId);
      if (!existing) return null;
      const result = await this.db
        .update(inventoryAssets)
        .set({ assignedTo, assignedBy, assignedDate })
        .where(eq(inventoryAssets.id, id))
        .returning();
      return result[0];
    } catch (error) {
      console.error("InventoryRepository.updateAssetAssignment error:", error);
      throw error;
    }
  }

  // Tickets
  public async findAllTickets(filters: { tenantId: string; empId?: number; limit?: number; offset?: number }) {
    try {
      const conditions: any[] = [eq(inventoryTickets.tenantId, filters.tenantId)];
      if (filters.empId) conditions.push(eq(inventoryTickets.empId, filters.empId));
      return await this.db
        .select()
        .from(inventoryTickets)
        .where(and(...conditions))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("InventoryRepository.findAllTickets error:", error);
      throw error;
    }
  }

  public async createTicket(data: any) {
    try {
      const result = await this.db.insert(inventoryTickets).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("InventoryRepository.createTicket error:", error);
      throw error;
    }
  }
}
