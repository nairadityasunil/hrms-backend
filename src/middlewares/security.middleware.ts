import helmet from "helmet";
import hpp from "hpp";
import rateLimit from "express-rate-limit";
import { Application } from "express";
import { logger } from "../utils/logger";

export class SecurityMiddleware {
  public static configure(app: Application): void {
    // 1. Helmet HTTP Security Headers
    app.use(
      helmet({
        contentSecurityPolicy: false, // Disabled for API flexibility
        crossOriginEmbedderPolicy: false
      })
    );

    // 2. HTTP Parameter Pollution Protection
    app.use(hpp());

    // 3. Rate Limiting Middleware
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 minutes window
      max: 500, // Limit each IP to 500 requests per windowMs
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) => {
        logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
        res.status(429).json({
          success: false,
          error: "Too many requests from this IP, please try again after 15 minutes."
        });
      }
    });

    app.use("/api/", limiter);
  }
}
