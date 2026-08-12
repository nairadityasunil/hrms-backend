import { Server as HttpServer } from "http";
import { Server as SocketIOServer, Socket } from "socket.io";
import { and, eq } from "drizzle-orm";
import { ChatService } from "./ChatService";
import { logger } from "../utils/logger";
import { TokenService } from "../utils/TokenService";
import { db } from "../db/index";
import { employees, sessions } from "../db/schema";
import { RbacService } from "./RbacService";
import { AuthContext, buildAuthContext } from "../security/AuthContext";

export class ChatSocketService {
  private static instance: ChatSocketService;
  private io: SocketIOServer | null = null;
  private chatService: ChatService;

  private constructor() {
    this.chatService = new ChatService();
  }

  public static getInstance(): ChatSocketService {
    if (!ChatSocketService.instance) {
      ChatSocketService.instance = new ChatSocketService();
    }
    return ChatSocketService.instance;
  }

  public initialize(httpServer: HttpServer): void {
    this.io = new SocketIOServer(httpServer, {
      cors: {
        origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(",") : ["http://localhost:3000", "http://localhost:5173"],
        methods: ["GET", "POST"],
        credentials: true
      }
    });

    this.io.use(async (socket, next) => {
      try {
        const bearer = socket.handshake.headers.authorization;
        const token = socket.handshake.auth?.token || (typeof bearer === "string" && bearer.startsWith("Bearer ") ? bearer.slice(7) : undefined);
        if (!token) return next(new Error("Authentication required."));

        const decoded = TokenService.verifyAccessToken(token);
        const employeeId = Number.parseInt(decoded.sub, 10);
        const [emp] = await db.select().from(employees).where(eq(employees.id, employeeId));
        if (!emp || !emp.isActive || emp.status === "Archived" || emp.status === "Terminated" || emp.tokenVersion !== decoded.tokenVersion) {
          return next(new Error("Invalid authenticated user."));
        }

        const [session] = await db
          .select()
          .from(sessions)
          .where(and(eq(sessions.id, decoded.sessionId), eq(sessions.isRevoked, false)));
        if (!session || session.employeeId !== emp.id || session.tenantId !== emp.tenantId || new Date() > session.expiresAt) {
          return next(new Error("Invalid or expired session."));
        }

        const { roles, permissions } = await RbacService.getEmployeeRolesAndPermissions(emp.id);
        socket.data.auth = buildAuthContext({
          ...decoded,
          empId: emp.empId,
          email: emp.email,
          tenantId: emp.tenantId,
          tokenVersion: emp.tokenVersion,
          roles,
          permissions
        });
        next();
      } catch {
        next(new Error("Invalid or expired access token."));
      }
    });

    this.io.on("connection", (socket: Socket) => {
      const auth = socket.data.auth as AuthContext;
      logger.info(`WebSocket client connected: ${socket.id} employee=${auth.employeeId}`);

      socket.on("join_channel", async (channelId: string) => {
        try {
          await this.chatService.getMessages(auth, channelId);
          socket.join(channelId);
          logger.info(`Socket ${socket.id} joined channel room: ${channelId}`);
        } catch (error: any) {
          socket.emit("chat_error", { error: error.message });
        }
      });

      socket.on("leave_channel", (channelId: string) => {
        socket.leave(channelId);
      });

      socket.on("send_message", async (data: any) => {
        try {
          const savedMessage = await this.chatService.sendMessage(auth, data);
          this.io?.to(data.channelId).emit("receive_message", savedMessage);
        } catch (error: any) {
          logger.error(`Error processing socket message: ${error.message}`);
          socket.emit("chat_error", { error: error.message });
        }
      });

      socket.on("disconnect", () => {
        logger.info(`WebSocket client disconnected: ${socket.id}`);
      });
    });

    logger.info("Realtime WebSocket chat service initialized.");
  }

  public close(): void {
    if (this.io) {
      this.io.close();
      this.io = null;
    }
  }

  public getIo(): SocketIOServer | null {
    return this.io;
  }
}
