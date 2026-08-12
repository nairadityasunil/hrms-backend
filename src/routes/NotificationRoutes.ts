import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { NotificationController } from "../controllers/NotificationController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateParams } from "../middlewares/validation.middleware";
import { CreateNotificationSchema } from "../validators/notification.validator";
import { StringIdParamSchema } from "../validators/common.validator";


export class NotificationRoutes implements IRoute {
  public path = "/api/notifications";
  public router = Router();
  private notificationController: NotificationController;

  constructor(notificationController = new NotificationController()) {
    this.notificationController = notificationController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("notification.read"), this.notificationController.getNotifications);
    this.router.post(`${this.path}`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("notification.read"), validateBody(CreateNotificationSchema), this.notificationController.createNotification);
    this.router.put(`${this.path}/:id/read`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("notification.read"), validateParams(StringIdParamSchema), this.notificationController.markAsRead);
  }
}


