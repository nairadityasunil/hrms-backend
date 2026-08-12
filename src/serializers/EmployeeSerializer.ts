import { IJwtPayload } from "../utils/TokenService";
import { PolicyEngine } from "../services/PolicyEngine";

export class EmployeeSerializer {
  
  /**
   * Serializes a single employee database entity according to the viewer's field authorization rights.
   */
  public static serialize(emp: any, currentUser: IJwtPayload) {
    if (!emp) return null;

    const masks = PolicyEngine.getFieldMasks(currentUser, emp.id);

    const serialized = { ...emp };

    // Remove internal credentials & hash from API response
    delete serialized.passwordHash;
    delete serialized.tokenVersion;

    // Apply Salary Field Masking
    if (masks.maskSalary) {
      serialized.salary = 0;
      serialized.incrementDue = "CONFIDENTIAL";
    }

    // Apply Bank Details Field Masking
    if (masks.maskBank && serialized.bank) {
      const rawAccount = serialized.bank.account || "";
      const maskedAccount = rawAccount.length > 4 
        ? "•".repeat(Math.max(0, rawAccount.length - 4)) + rawAccount.slice(-4)
        : "••••••••";

      serialized.bank = {
        ...serialized.bank,
        account: maskedAccount,
        ifsc: "••••••••",
        taxId: "CONFIDENTIAL"
      };
    }

    return serialized;
  }

  /**
   * Serializes a list of employee database entities according to the viewer's field authorization rights.
   */
  public static serializeMany(employees: any[], currentUser: IJwtPayload) {
    return employees.map(emp => this.serialize(emp, currentUser));
  }
}
