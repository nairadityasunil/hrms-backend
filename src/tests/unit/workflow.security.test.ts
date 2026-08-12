import { describe, it, expect } from "vitest";
import { AiService } from "../../services/AiService";
import { PasswordService } from "../../utils/PasswordService";

describe("Unit Test: Business Workflows & Chaos Fallback Recovery", () => {
  it("should return reliable fallback OCR response when AI scanning is unconfigured or fails", async () => {
    const aiService = new AiService();
    const result = await aiService.scanDocument("Passport ID Proof", undefined, "Yash Raval");

    expect(result.success).toBe(true);
    expect(result.confidence).toContain("Fallback Protection");
    expect(result.extractedData.documentCategory).toEqual("Passport ID Proof");
    expect(result.extractedData.fullName).toEqual("Yash Raval");
  });

  it("should handle Bank Passbook fallback data generation correctly", async () => {
    const aiService = new AiService();
    const result = await aiService.scanDocument("Bank Passbook", undefined, "Yash Raval");

    expect(result.extractedData.bankName).toEqual("HDFC Bank Ltd");
    expect(result.extractedData.accountNo).toEqual("5010098129381");
    expect(result.extractedData.ifscCode).toEqual("HDFC0001829");
  });
});

describe("Unit Test: OWASP Security Input Validation Assertions", () => {
  it("should reject passwords that violate security policy complexity", () => {
    const shortPass = PasswordService.validatePasswordPolicy("Pass1!");
    expect(shortPass.isValid).toBe(false);

    const noSpecial = PasswordService.validatePasswordPolicy("Password123");
    expect(noSpecial.isValid).toBe(false);

    const validPass = PasswordService.validatePasswordPolicy("SecureP@ss2026!");
    expect(validPass.isValid).toBe(true);
  });
});
