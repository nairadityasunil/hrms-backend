import { Response } from "express";
import { ChatService } from "../services/ChatService";
import { catchAsync } from "../utils/catchAsync";
import { ApiResponse } from "../utils/response";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AuthenticationException } from "../errors/exceptions";

export class ChatController {
  private chatService: ChatService;

  constructor(chatService = new ChatService()) {
    this.chatService = chatService;
  }

  public getChannels = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const channels = await this.chatService.getChannels(req.auth);
    return ApiResponse.success(res, channels, "Chat channels fetched", "CHANNELS_FETCHED");
  });

  public getMessages = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const messages = await this.chatService.getMessages(req.auth, req.params.channelId);
    return ApiResponse.success(res, messages, "Channel messages fetched", "MESSAGES_FETCHED");
  });

  public sendMessage = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const message = await this.chatService.sendMessage(req.auth, req.body);
    return ApiResponse.created(res, message, "Chat message sent", "MESSAGE_SENT");
  });

  public createChannel = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
    if (!req.auth) throw new AuthenticationException();
    const channel = await this.chatService.createChannel(req.auth, req.body);
    return ApiResponse.created(res, channel, "Chat channel created", "CHANNEL_CREATED");
  });
}
