import { BaseRepository } from "./BaseRepository";
import { candidates, jobRequisitions } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class AtsRepository extends BaseRepository {
  // Candidates
  public async findAllCandidates(filters: { tenantId: string; limit?: number; offset?: number }) {
    try {
      return await this.db
        .select()
        .from(candidates)
        .where(eq(candidates.tenantId, filters.tenantId))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("AtsRepository.findAllCandidates error:", error);
      throw error;
    }
  }

  public async findCandidateById(id: string, tenantId: string) {
    try {
      const result = await this.db
        .select()
        .from(candidates)
        .where(and(eq(candidates.id, id), eq(candidates.tenantId, tenantId)));
      return result[0] || null;
    } catch (error) {
      console.error("AtsRepository.findCandidateById error:", error);
      throw error;
    }
  }

  public async createCandidate(data: any) {
    try {
      const result = await this.db.insert(candidates).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("AtsRepository.createCandidate error:", error);
      throw error;
    }
  }

  public async updateCandidate(id: string, data: any, tenantId: string) {
    try {
      const existing = await this.findCandidateById(id, tenantId);
      if (!existing) return null;
      const result = await this.db
        .update(candidates)
        .set(data)
        .where(and(eq(candidates.id, id), eq(candidates.tenantId, tenantId)))
        .returning();
      return result[0];
    } catch (error) {
      console.error("AtsRepository.updateCandidate error:", error);
      throw error;
    }
  }

  // Job Requisitions
  public async findAllJobReqs(filters: { tenantId: string; limit?: number; offset?: number }) {
    try {
      return await this.db
        .select()
        .from(jobRequisitions)
        .where(eq(jobRequisitions.tenantId, filters.tenantId))
        .limit(Math.min(filters.limit || 100, 100))
        .offset(filters.offset || 0);
    } catch (error) {
      console.error("AtsRepository.findAllJobReqs error:", error);
      throw error;
    }
  }

  public async createJobReq(data: any) {
    try {
      const result = await this.db.insert(jobRequisitions).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("AtsRepository.createJobReq error:", error);
      throw error;
    }
  }
}
