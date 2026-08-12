import { NotificationRepository } from "../repositories/NotificationRepository";
import { AuthContext } from "../security/AuthContext";

export class NotificationService {
  private notificationRepository: NotificationRepository;

  constructor(notificationRepository = new NotificationRepository()) {
    this.notificationRepository = notificationRepository;
  }

  public async getNotifications(auth: AuthContext, filters?: { limit?: number; offset?: number }) {
    return await this.notificationRepository.findAll({ tenantId: auth.tenantId, limit: filters?.limit, offset: filters?.offset });
  }

  public async createNotification(auth: AuthContext, data: any) {
    const payload = {
      id: `NOTIF-${Math.floor(100 + Math.random() * 900)}`,
      tenantId: auth.tenantId,
      title: data.title,
      message: data.message,
      module: data.module || "System",
      priority: data.priority || "Medium",
      read: false,
      date: new Date().toISOString().slice(0, 10)
    };

    return await this.notificationRepository.create(payload);
  }

  public async markAsRead(auth: AuthContext, id: string) {
    return await this.notificationRepository.markAsRead(id, auth.tenantId);
  }
}
