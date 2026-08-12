export interface FeatureFlagRule {
  enabled: boolean;
  allowedTenants?: string[];
  allowedRoles?: string[];
  percentage?: number; // 0 to 100 percentage rollout
}

export class FeatureFlagService {
  private static instance: FeatureFlagService;

  private flags: Map<string, FeatureFlagRule> = new Map([
    ["FEATURE_AI_DOCUMENT_SCAN", { enabled: true }],
    ["FEATURE_REALTIME_WEBSOCKET_CHAT", { enabled: true }],
    ["FEATURE_AUTOMATED_LEAVE_APPROVAL", { enabled: false, percentage: 10 }],
    ["FEATURE_EXPENSE_RECEIPT_OCR", { enabled: true }]
  ]);

  private constructor() {}

  public static getInstance(): FeatureFlagService {
    if (!FeatureFlagService.instance) {
      FeatureFlagService.instance = new FeatureFlagService();
    }
    return FeatureFlagService.instance;
  }

  /**
   * Evaluates if a feature flag is active for a given context (tenant, user, role).
   */
  public isEnabled(flagKey: string, context: { tenantId?: string; roles?: string[]; userId?: string } = {}): boolean {
    const rule = this.flags.get(flagKey);
    if (!rule || !rule.enabled) {
      return false;
    }

    // Tenant check
    if (rule.allowedTenants && context.tenantId) {
      if (!rule.allowedTenants.includes(context.tenantId)) {
        return false;
      }
    }

    // Role check
    if (rule.allowedRoles && context.roles) {
      const hasRole = context.roles.some(role => rule.allowedRoles!.includes(role));
      if (!hasRole) return false;
    }

    // Percentage rollout check
    if (rule.percentage !== undefined && context.userId) {
      const hash = this.simpleHash(`${context.userId}:${flagKey}`);
      if (hash % 100 >= rule.percentage) {
        return false;
      }
    }

    return true;
  }

  /**
   * Dynamically toggles or overrides a feature flag at runtime.
   */
  public setFlag(flagKey: string, rule: FeatureFlagRule): void {
    this.flags.set(flagKey, rule);
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = (hash << 5) - hash + str.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }
}

export const featureFlags = FeatureFlagService.getInstance();
