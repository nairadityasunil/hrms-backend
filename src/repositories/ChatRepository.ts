import { BaseRepository } from "./BaseRepository";
import { chatChannels, chatMessages } from "../db/schema";
import { eq, and } from "drizzle-orm";

export class ChatRepository extends BaseRepository {
  public async findAllChannels(tenantId: string) {
    try {
      return await this.db.select().from(chatChannels).where(eq(chatChannels.tenantId, tenantId));
    } catch (error) {
      console.error("ChatRepository.findAllChannels error:", error);
      throw error;
    }
  }

  public async findMessagesByChannel(tenantId: string, channelId: string) {
    try {
      return await this.db.select().from(chatMessages).where(and(eq(chatMessages.tenantId, tenantId), eq(chatMessages.channelId, channelId)));
    } catch (error) {
      console.error("ChatRepository.findMessagesByChannel error:", error);
      throw error;
    }
  }

  public async findChannelById(tenantId: string, channelId: string) {
    try {
      const result = await this.db.select().from(chatChannels).where(and(eq(chatChannels.tenantId, tenantId), eq(chatChannels.id, channelId)));
      return result[0] || null;
    } catch (error) {
      console.error("ChatRepository.findChannelById error:", error);
      throw error;
    }
  }

  public async createMessage(data: any) {
    try {
      const result = await this.db.insert(chatMessages).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("ChatRepository.createMessage error:", error);
      throw error;
    }
  }

  public async createChannel(data: any) {
    try {
      const result = await this.db.insert(chatChannels).values(data).returning();
      return result[0];
    } catch (error) {
      console.error("ChatRepository.createChannel error:", error);
      throw error;
    }
  }
}
