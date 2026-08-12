import http from "http";
import { logger } from "./logger";
import { DatabaseService } from "../db/index";
import { ChatSocketService } from "../services/ChatSocketService";

export class GracefulShutdownManager {
  private static instance: GracefulShutdownManager;
  private server: http.Server | null = null;
  private isShuttingDown = false;

  private constructor() {}

  public static getInstance(): GracefulShutdownManager {
    if (!GracefulShutdownManager.instance) {
      GracefulShutdownManager.instance = new GracefulShutdownManager();
    }
    return GracefulShutdownManager.instance;
  }

  public register(server: http.Server): void {
    this.server = server;

    process.on("SIGTERM", () => this.shutdown("SIGTERM"));
    process.on("SIGINT", () => this.shutdown("SIGINT"));
    process.on("uncaughtException", (err) => {
      logger.error(`Uncaught Exception: ${err.message}`, { stack: err.stack });
      this.shutdown("uncaughtException", 1);
    });
    process.on("unhandledRejection", (reason) => {
      logger.error("Unhandled Rejection:", { reason });
      this.shutdown("unhandledRejection", 1);
    });
  }

  public isDraining(): boolean {
    return this.isShuttingDown;
  }

  private async shutdown(signal: string, exitCode = 0): Promise<void> {
    if (this.isShuttingDown) return;
    this.isShuttingDown = true;

    logger.warn(`🛑 Received ${signal}. Starting Graceful Shutdown connection drain...`);

    // 10-second safety timeout for forced exit
    const forceExitTimeout = setTimeout(() => {
      logger.error("⚠️ Forcefully terminating server due to shutdown timeout (10s)");
      process.exit(1);
    }, 10000);

    try {
      // 1. Close HTTP server and stop accepting new connections
      if (this.server) {
        await new Promise<void>((resolve) => {
          this.server?.close(() => {
            logger.info("✅ HTTP Server closed cleanly.");
            resolve();
          });
        });
      }

      // 2. Close Socket.IO WebSocket Connections
      try {
        ChatSocketService.getInstance().close();
        logger.info("✅ WebSocket Server closed cleanly.");
      } catch (err: any) {
        logger.error("WebSocket shutdown error:", { error: err.message });
      }

      // 3. Clear forceExit timeout
      clearTimeout(forceExitTimeout);
      logger.info("⚡ Graceful Shutdown Completed Successfully.");
      process.exit(exitCode);
    } catch (err: any) {
      logger.error("Error during graceful shutdown execution:", { error: err.message });
      process.exit(1);
    }
  }
}

export const shutdownManager = GracefulShutdownManager.getInstance();
