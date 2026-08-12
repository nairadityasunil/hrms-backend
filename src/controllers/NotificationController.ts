import { Response } from "express";
import { NotificationService } from "../services/NotificationService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";

export class NotificationController {
  private notificationService: NotificationService;

  constructor(notificationService = new NotificationService()) {
    this.notificationService = notificationService;
  }

  public getNotifications = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const { limit, offset } = req.query;
    const list = await this.notificationService.getNotifications(req.auth, {
      limit: limit ? Number(limit) : undefined,
      offset: offset ? Number(offset) : undefined
    });
    return ApiResponse.success(res, list, "Notifications fetched", "NOTIFICATIONS_FETCHED");
  });

  public createNotification = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const notif = await this.notificationService.createNotification(req.auth, req.body);
    return ApiResponse.created(res, notif, "Notification created successfully", "NOTIFICATION_CREATED");
  });

  public markAsRead = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const updated = await this.notificationService.markAsRead(req.auth, req.params.id);
    return ApiResponse.success(res, updated, "Notification marked as read", "NOTIFICATION_READ");
  });
}
