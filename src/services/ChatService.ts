import { ChatRepository } from "../repositories/ChatRepository";
import { AuthContext } from "../security/AuthContext";
import { AuthorizationException, NotFoundException } from "../errors/exceptions";
import { ErrorCatalog } from "../errors/error.catalog";

export class ChatService {
  private chatRepository: ChatRepository;

  constructor(chatRepository = new ChatRepository()) {
    this.chatRepository = chatRepository;
  }

  private canAccessChannel(auth: AuthContext, channel: any): boolean {
    if (auth.permissions.includes("admin.all")) return true;
    const memberIds = Array.isArray(channel.memberIds) ? channel.memberIds.map((id: any) => Number(id)) : [];
    return !channel.isPrivate || memberIds.includes(auth.employeeId) || channel.createdById === auth.employeeId;
  }

  public async getChannels(auth: AuthContext) {
    const channels = await this.chatRepository.findAllChannels(auth.tenantId);
    return channels.filter(channel => this.canAccessChannel(auth, channel));
  }

  public async getMessages(auth: AuthContext, channelId: string) {
    const channel = await this.chatRepository.findChannelById(auth.tenantId, channelId);
    if (!channel) throw new NotFoundException(ErrorCatalog.NOTIFICATION_NOT_FOUND, "Chat channel not found");
    if (!this.canAccessChannel(auth, channel)) throw new AuthorizationException(undefined, "Forbidden. Channel membership required.");
    return await this.chatRepository.findMessagesByChannel(auth.tenantId, channelId);
  }

  public async sendMessage(auth: AuthContext, data: any) {
    const channel = await this.chatRepository.findChannelById(auth.tenantId, data.channelId);
    if (!channel) throw new NotFoundException(ErrorCatalog.NOTIFICATION_NOT_FOUND, "Chat channel not found");
    if (!this.canAccessChannel(auth, channel)) throw new AuthorizationException(undefined, "Forbidden. Channel membership required.");
    const payload = {
      id: data.id || `msg-${Date.now()}`,
      tenantId: auth.tenantId,
      channelId: data.channelId,
      senderId: auth.employeeId,
      senderName: auth.email,
      senderRole: auth.roles[0] || "Employee",
      text: data.text || "",
      timestamp: data.timestamp || new Date().toLocaleTimeString("en-US", { hour12: false, hour: "2-digit", minute: "2-digit" }),
      fileUrl: data.fileUrl || null,
      fileName: data.fileName || null,
      fileType: data.fileType || null,
      reactions: data.reactions || [],
      replyToId: data.replyToId || null
    };

    return await this.chatRepository.createMessage(payload);
  }

  public async createChannel(auth: AuthContext, data: any) {
    const payload = {
      id: data.id || `channel-${Date.now()}`,
      tenantId: auth.tenantId,
      type: data.type || "group",
      name: data.name,
      description: data.description || "",
      createdById: auth.employeeId,
      memberIds: Array.from(new Set([auth.employeeId, ...(data.memberIds || []).map((id: any) => Number(id))])),
      dept: data.dept || "All",
      isPrivate: Boolean(data.isPrivate),
      createdAt: data.createdAt || new Date().toISOString().slice(0, 10)
    };

    return await this.chatRepository.createChannel(payload);
  }
}
