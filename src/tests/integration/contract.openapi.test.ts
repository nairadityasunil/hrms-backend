import { describe, it, expect } from "vitest";
import openapiSpec from "../../../docs/openapi.json";

describe("Integration Test: OpenAPI 3.1 Contract Verification", () => {
  it("should contain valid OpenAPI 3.1 version and metadata", () => {
    expect(openapiSpec.openapi).toEqual("3.1.0");
    expect(openapiSpec.info.title).toContain("HRMS Enterprise Core");
    expect(openapiSpec.paths).toBeDefined();
  });

  it("should define core health and liveness paths", () => {
    expect(openapiSpec.paths["/live"]).toBeDefined();
    expect(openapiSpec.paths["/ready"]).toBeDefined();
    expect(openapiSpec.paths["/metrics"]).toBeDefined();
  });

  it("should define Bearer JWT security scheme", () => {
    expect(openapiSpec.components.securitySchemes.bearerAuth).toBeDefined();
    expect(openapiSpec.components.securitySchemes.bearerAuth.scheme).toEqual("bearer");
  });
});
