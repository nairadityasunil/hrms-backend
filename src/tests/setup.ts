import { beforeAll, afterAll } from "vitest";

beforeAll(() => {
  process.env.NODE_ENV = "test";
  process.env.JWT_ACCESS_SECRET = "test_jwt_access_secret_123891!";
  process.env.JWT_REFRESH_SECRET = "test_jwt_refresh_secret_123891!";
});

afterAll(() => {
  // Test Cleanup Hook
});
