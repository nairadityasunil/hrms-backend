import { describe, it, expect } from "vitest";
import { featureFlags } from "../../config/flags";

describe("Unit Test: Feature Flag Service", () => {
  it("should evaluate enabled global flags", () => {
    expect(featureFlags.isEnabled("FEATURE_AI_DOCUMENT_SCAN")).toBe(true);
  });

  it("should enforce tenant isolation in feature flags", () => {
    featureFlags.setFlag("FEATURE_TENANT_SPECIFIC", {
      enabled: true,
      allowedTenants: ["tenant_acme"]
    });

    expect(featureFlags.isEnabled("FEATURE_TENANT_SPECIFIC", { tenantId: "tenant_acme" })).toBe(true);
    expect(featureFlags.isEnabled("FEATURE_TENANT_SPECIFIC", { tenantId: "tenant_stark" })).toBe(false);
  });

  it("should enforce role targeting in feature flags", () => {
    featureFlags.setFlag("FEATURE_BETA_MANAGER_PANEL", {
      enabled: true,
      allowedRoles: ["Manager", "Super Admin"]
    });

    expect(featureFlags.isEnabled("FEATURE_BETA_MANAGER_PANEL", { roles: ["Manager"] })).toBe(true);
    expect(featureFlags.isEnabled("FEATURE_BETA_MANAGER_PANEL", { roles: ["Employee"] })).toBe(false);
  });
});
