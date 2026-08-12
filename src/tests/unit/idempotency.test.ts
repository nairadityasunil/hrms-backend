import { describe, it, expect, vi } from "vitest";
import { idempotencyMiddleware, idempotencyStore } from "../../middlewares/idempotency.middleware";

describe("Unit Test: Idempotency Middleware for State Mutations", () => {
  it("should pass-through non-mutating GET requests", () => {
    const req: any = { method: "GET", headers: { "idempotency-key": "idemp_100" } };
    const res: any = {};
    const next = vi.fn();

    idempotencyMiddleware(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it("should replay saved response for duplicate Idempotency-Key", () => {
    const key = "idemp_duplicate_test";
    idempotencyStore.save(key, 201, { success: true, id: "leave_991" });

    const req: any = { method: "POST", headers: { "idempotency-key": key, "x-request-id": "req_1" } };
    let jsonBody: any = null;
    let statusCode: number = 0;

    const res: any = {
      setHeader: vi.fn(),
      status: (code: number) => {
        statusCode = code;
        return {
          json: (body: any) => { jsonBody = body; }
        };
      }
    };
    const next = vi.fn();

    idempotencyMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(statusCode).toEqual(201);
    expect(jsonBody).toEqual({ success: true, id: "leave_991" });
    expect(res.setHeader).toHaveBeenCalledWith("X-Idempotency-Replay", "true");
  });

  it("should return 409 Conflict if duplicate request is currently processing", () => {
    const key = "idemp_processing_test";
    idempotencyStore.markProcessing(key);

    const req: any = { method: "POST", headers: { "idempotency-key": key, "x-request-id": "req_2" } };
    let jsonBody: any = null;
    let statusCode: number = 0;

    const res: any = {
      status: (code: number) => {
        statusCode = code;
        return {
          json: (body: any) => { jsonBody = body; }
        };
      }
    };
    const next = vi.fn();

    idempotencyMiddleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(statusCode).toEqual(409);
    expect(jsonBody.code).toEqual("CONCURRENT_MUTATION_IN_PROGRESS");

    idempotencyStore.clearProcessing(key);
  });
});
