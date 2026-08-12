import { Request, Response, NextFunction } from "express";

interface IdempotencyRecord {
  status: number;
  headers: Record<string, any>;
  body: any;
  createdAt: number;
}

class IdempotencyStore {
  private static instance: IdempotencyStore;
  private store: Map<string, IdempotencyRecord> = new Map();
  private processingKeys: Set<string> = new Set();
  private ttlMs = 24 * 60 * 60 * 1000; // 24 Hours retention

  private constructor() {
    setInterval(() => this.cleanupExpired(), 60 * 60 * 1000);
  }

  public static getInstance(): IdempotencyStore {
    if (!IdempotencyStore.instance) {
      IdempotencyStore.instance = new IdempotencyStore();
    }
    return IdempotencyStore.instance;
  }

  public get(key: string): IdempotencyRecord | null {
    const record = this.store.get(key);
    if (!record) return null;
    if (Date.now() - record.createdAt > this.ttlMs) {
      this.store.delete(key);
      return null;
    }
    return record;
  }

  public isProcessing(key: string): boolean {
    return this.processingKeys.has(key);
  }

  public markProcessing(key: string): void {
    this.processingKeys.add(key);
  }

  public save(key: string, status: number, body: any): void {
    this.processingKeys.delete(key);
    this.store.set(key, {
      status,
      headers: { "X-Idempotency-Replay": "true" },
      body,
      createdAt: Date.now()
    });
  }

  public clearProcessing(key: string): void {
    this.processingKeys.delete(key);
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (now - record.createdAt > this.ttlMs) {
        this.store.delete(key);
      }
    }
  }
}

export const idempotencyStore = IdempotencyStore.getInstance();

/**
 * Enterprise Idempotency Middleware for state-modifying requests (POST, PUT, PATCH).
 * Expects `Idempotency-Key` header from client.
 */
export function idempotencyMiddleware(req: Request, res: Response, next: NextFunction): void {
  const idempotencyKey = req.headers["idempotency-key"] as string;

  // Only apply to state-mutating HTTP methods when key is supplied
  if (!idempotencyKey || !["POST", "PUT", "PATCH"].includes(req.method)) {
    return next();
  }

  // 1. Check if identical request is currently executing
  if (idempotencyStore.isProcessing(idempotencyKey)) {
    return res.status(409).json({
      success: false,
      code: "CONCURRENT_MUTATION_IN_PROGRESS",
      message: "A request with this Idempotency-Key is currently being processed.",
      requestId: (req.headers["x-request-id"] as string) || "req_unknown",
      timestamp: new Date().toISOString()
    }) as any;
  }

  // 2. Check if response for this idempotency key was previously saved
  const savedResponse = idempotencyStore.get(idempotencyKey);
  if (savedResponse) {
    res.setHeader("X-Idempotency-Replay", "true");
    return res.status(savedResponse.status).json(savedResponse.body) as any;
  }

  // 3. Mark processing and intercept res.json to save output
  idempotencyStore.markProcessing(idempotencyKey);

  const originalJson = res.json.bind(res);
  res.json = (body: any) => {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      idempotencyStore.save(idempotencyKey, res.statusCode, body);
    } else {
      idempotencyStore.clearProcessing(idempotencyKey);
    }
    return originalJson(body);
  };

  next();
}
