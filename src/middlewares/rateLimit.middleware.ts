import { Request, Response, NextFunction } from "express";

interface IRateLimitBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, IRateLimitBucket>();

export const rateLimiter = (options: { windowMs?: number; max?: number; message?: string }) => {
  const windowMs = options.windowMs || 15 * 60 * 1000; // 15 Minutes default
  const max = options.max || 10; // Max 10 requests per window
  const message = options.message || "Too many requests. Please try again later.";

  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || "unknown"}_${req.originalUrl}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 1, resetAt: now + windowMs };
      buckets.set(key, bucket);
      return next();
    }

    bucket.count++;
    if (bucket.count > max) {
      return res.status(429).json({
        success: false,
        error: message,
        retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000)
      });
    }

    next();
  };
};
