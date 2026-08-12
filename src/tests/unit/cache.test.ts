import { describe, it, expect, beforeEach } from "vitest";
import { cacheService } from "../../cache/CacheService";

describe("Unit Test: Multi-Tier CacheService", () => {
  beforeEach(() => {
    cacheService.clear();
  });

  it("should set and get values from L1 cache", () => {
    cacheService.set("key_1", { name: "Test Object" }, 10000);
    const value = cacheService.get<{ name: string }>("key_1");

    expect(value).toEqual({ name: "Test Object" });
    const metrics = cacheService.getMetrics();
    expect(metrics.l1Hits).toBeGreaterThan(0);
  });

  it("should invalidate cache entries by prefix", () => {
    cacheService.set("rbac:employee:14:perms", ["employee.read"]);
    cacheService.set("rbac:employee:14:roles", ["Employee"]);
    cacheService.set("other:key", "keep");

    cacheService.delByPrefix("rbac:employee:14");

    expect(cacheService.get("rbac:employee:14:perms")).toBeNull();
    expect(cacheService.get("rbac:employee:14:roles")).toBeNull();
    expect(cacheService.get("other:key")).toEqual("keep");
  });

  it("should invalidate cache entries by tag", () => {
    cacheService.set("user_10", "data", 10000, ["tenant_alpha"]);
    cacheService.set("user_20", "data", 10000, ["tenant_beta"]);

    cacheService.delByTag("tenant_alpha");

    expect(cacheService.get("user_10")).toBeNull();
    expect(cacheService.get("user_20")).toEqual("data");
  });

  it("should handle Cache-Aside getOrFetch with request stampede coalescing", async () => {
    let dbCallCount = 0;
    const fetcher = async () => {
      dbCallCount++;
      return { id: 100, role: "Admin" };
    };

    // Execute concurrent fetches
    const results = await Promise.all([
      cacheService.getOrFetch("coalesce_key", fetcher),
      cacheService.getOrFetch("coalesce_key", fetcher),
      cacheService.getOrFetch("coalesce_key", fetcher)
    ]);

    expect(results[0]).toEqual({ id: 100, role: "Admin" });
    expect(dbCallCount).toEqual(1); // Coalescing lock ensured fetcher ran exactly once!
  });
});
