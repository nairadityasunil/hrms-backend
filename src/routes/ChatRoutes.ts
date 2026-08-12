import { Router } from "express";
import { IRoute } from "../interfaces/route.interface";
import { ChatController } from "../controllers/ChatController";
import { AuthMiddleware } from "../middlewares/auth.middleware";
import { validateBody, validateParams } from "../middlewares/validation.middleware";
import { SendMessageSchema, CreateChannelSchema } from "../validators/chat.validator";


export class ChatRoutes implements IRoute {
  public path = "/api/chat";
  public router = Router();
  private chatController: ChatController;

  constructor(chatController = new ChatController()) {
    this.chatController = chatController;
    this.initializeRoutes();
  }

  private initializeRoutes() {
    this.router.get(`${this.path}/channels`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("chat.access"), this.chatController.getChannels);
    this.router.post(`${this.path}/channels`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("chat.access"), validateBody(CreateChannelSchema), this.chatController.createChannel);
    this.router.get(`${this.path}/messages/:channelId`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("chat.access"), this.chatController.getMessages);
    this.router.post(`${this.path}/messages`, AuthMiddleware.authenticate, AuthMiddleware.requirePermission("chat.access"), validateBody(SendMessageSchema), this.chatController.sendMessage);
  }
}


