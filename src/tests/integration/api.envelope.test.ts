import { describe, it, expect } from "vitest";
import request from "supertest";
import { App } from "../../app";
import { HealthRoutes } from "../../routes/HealthRoutes";

const appInstance = new App([new HealthRoutes()]).app;

describe("Integration Test: Core SRE & Health Probes", () => {
  it("GET /live should return HTTP 200 Alive", async () => {
    const res = await request(appInstance).get("/live");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("alive");
    expect(res.body.timestamp).toBeDefined();
  });

  it("GET /ready should return HTTP 200 (if DB active) or HTTP 503 (if DB offline)", async () => {
    const res = await request(appInstance).get("/ready");
    expect([200, 503]).toContain(res.status);
    expect(res.body.status).toBeDefined();
  });

  it("GET /metrics unauthenticated should return HTTP 401", async () => {
    const res = await request(appInstance).get("/metrics");
    expect(res.status).toBe(401);
  });
});
