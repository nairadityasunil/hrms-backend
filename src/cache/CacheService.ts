interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  tags?: string[];
}

export interface CacheMetrics {
  l1Hits: number;
  l2Hits: number;
  misses: number;
  evictions: number;
}

export class CacheService {
  private static instance: CacheService;

  // L1 In-Memory Cache Store
  private l1Store: Map<string, CacheEntry<any>> = new Map();
  // L2 Secondary Cache Store (Redis-ready abstraction layer)
  private l2Store: Map<string, CacheEntry<any>> = new Map();

  private coalescingLocks: Map<string, Promise<any>> = new Map();
  private defaultTtlMs = 15 * 60 * 1000; // 15 Minutes

  private metrics: CacheMetrics = {
    l1Hits: 0,
    l2Hits: 0,
    misses: 0,
    evictions: 0
  };

  private constructor() {
    setInterval(() => this.cleanupExpired(), 5 * 60 * 1000);
  }

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  public getMetrics(): CacheMetrics {
    return { ...this.metrics };
  }

  /**
   * Multi-level get: Checks L1 memory cache first, then L2 distributed cache.
   */
  public get<T>(key: string): T | null {
    const now = Date.now();

    // 1. Check L1 Memory Cache
    const l1Entry = this.l1Store.get(key);
    if (l1Entry) {
      if (now <= l1Entry.expiresAt) {
        this.metrics.l1Hits++;
        return l1Entry.value as T;
      }
      this.l1Store.delete(key);
      this.metrics.evictions++;
    }

    // 2. Fallback to L2 Cache
    const l2Entry = this.l2Store.get(key);
    if (l2Entry) {
      if (now <= l2Entry.expiresAt) {
        this.metrics.l2Hits++;
        // Promote to L1 for hot access
        this.l1Store.set(key, l2Entry);
        return l2Entry.value as T;
      }
      this.l2Store.delete(key);
      this.metrics.evictions++;
    }

    this.metrics.misses++;
    return null;
  }

  /**
   * Sets cache entry across L1 and L2 tiers with optional tags.
   */
  public set<T>(key: string, value: T, ttlMs = this.defaultTtlMs, tags: string[] = []): void {
    const entry: CacheEntry<T> = {
      value,
      expiresAt: Date.now() + ttlMs,
      tags
    };

    this.l1Store.set(key, entry);
    this.l2Store.set(key, entry);
  }

  /**
   * Cache-Aside fetch helper with Cache Stampede Protection (Request Coalescing).
   */
  public async getOrFetch<T>(key: string, fetcher: () => Promise<T>, ttlMs = this.defaultTtlMs, tags: string[] = []): Promise<T> {
    const cached = this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    // Cache Stampede Protection: Coalesce duplicate concurrent fetch requests for the same key
    if (this.coalescingLocks.has(key)) {
      return await this.coalescingLocks.get(key);
    }

    const fetchPromise = (async () => {
      try {
        const fetched = await fetcher();
        if (fetched !== null && fetched !== undefined) {
          this.set(key, fetched, ttlMs, tags);
        }
        return fetched;
      } finally {
        this.coalescingLocks.delete(key);
      }
    })();

    this.coalescingLocks.set(key, fetchPromise);
    return await fetchPromise;
  }

  /**
   * Deletes a key from all cache tiers.
   */
  public del(key: string): void {
    this.l1Store.delete(key);
    this.l2Store.delete(key);
  }

  /**
   * Invalidates keys by string prefix (e.g. "rbac:employee:14").
   */
  public delByPrefix(prefix: string): void {
    for (const key of this.l1Store.keys()) {
      if (key.startsWith(prefix)) this.l1Store.delete(key);
    }
    for (const key of this.l2Store.keys()) {
      if (key.startsWith(prefix)) this.l2Store.delete(key);
    }
  }

  /**
   * Invalidates cache keys by tag.
   */
  public delByTag(tag: string): void {
    for (const [key, entry] of this.l1Store.entries()) {
      if (entry.tags && entry.tags.includes(tag)) this.l1Store.delete(key);
    }
    for (const [key, entry] of this.l2Store.entries()) {
      if (entry.tags && entry.tags.includes(tag)) this.l2Store.delete(key);
    }
  }

  public clear(): void {
    this.l1Store.clear();
    this.l2Store.clear();
  }

  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.l1Store.entries()) {
      if (now > entry.expiresAt) this.l1Store.delete(key);
    }
    for (const [key, entry] of this.l2Store.entries()) {
      if (now > entry.expiresAt) this.l2Store.delete(key);
    }
  }
}

export const cacheService = CacheService.getInstance();
