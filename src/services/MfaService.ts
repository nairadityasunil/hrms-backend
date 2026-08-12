import crypto from "crypto";
import { db } from "../db/index";
import { mfaMethods, mfaRecoveryCodes, employees } from "../db/schema";
import { eq, and } from "drizzle-orm";
import { PasswordService } from "../utils/PasswordService";
import { logger } from "../utils/logger";

export class MfaService {

  /**
   * Generates a 256-bit cryptographically secure random base32 TOTP secret string for setup.
   */
  public static generateTotpSecret(): string {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const bytes = crypto.randomBytes(20);
    let secret = "";
    for (const byte of bytes) {
      secret += alphabet[byte % alphabet.length];
    }
    return secret;
  }

  private static base32Decode(secret: string): Buffer {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const clean = secret.replace(/=+$/g, "").replace(/\s/g, "").toUpperCase();
    let bits = "";
    for (const char of clean) {
      const value = alphabet.indexOf(char);
      if (value < 0) throw new Error("Invalid TOTP secret encoding.");
      bits += value.toString(2).padStart(5, "0");
    }
    const bytes: number[] = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) {
      bytes.push(parseInt(bits.slice(i, i + 8), 2));
    }
    return Buffer.from(bytes);
  }

  private static generateTotpCode(secret: string, counter: number): string {
    const key = this.base32Decode(secret);
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(counter));
    const hmac = crypto.createHmac("sha1", key).update(buffer).digest();
    const offset = hmac[hmac.length - 1] & 0xf;
    const binary = ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);
    return (binary % 1_000_000).toString().padStart(6, "0");
  }

  private static verifyTotp(secret: string, token: string, window = 1): boolean {
    const cleanToken = token.trim();
    if (!/^\d{6}$/.test(cleanToken)) return false;
    const counter = Math.floor(Date.now() / 1000 / 30);
    for (let drift = -window; drift <= window; drift++) {
      const expected = this.generateTotpCode(secret, counter + drift);
      const expectedBuffer = Buffer.from(expected);
      const suppliedBuffer = Buffer.from(cleanToken);
      if (expectedBuffer.length === suppliedBuffer.length && crypto.timingSafeEqual(expectedBuffer, suppliedBuffer)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Generates 8 one-time MFA Recovery Codes.
   */
  public static generateRecoveryCodes(): string[] {
    const codes: string[] = [];
    for (let i = 0; i < 8; i++) {
      const code = crypto.randomBytes(4).toString("hex").toUpperCase();
      const formatted = `${code.slice(0, 4)}-${code.slice(4)}`;
      codes.push(formatted);
    }
    return codes;
  }

  /**
   * Sets up or updates the TOTP MFA Secret for an employee.
   */
  public static async setupMfa(employeeId: number): Promise<{ secret: string; otpauthUrl: string }> {
    const [emp] = await db.select().from(employees).where(eq(employees.id, employeeId));
    if (!emp) throw new Error("Employee not found");

    const secret = this.generateTotpSecret();
    const otpauthUrl = `otpauth://totp/eSparkBiz%20HRM:${encodeURIComponent(emp.email)}?secret=${secret}&issuer=eSparkBiz%20HRM`;

    // Delete existing pending setup if any
    await db.delete(mfaMethods).where(and(eq(mfaMethods.employeeId, employeeId), eq(mfaMethods.type, "TOTP")));

    // Save pending MFA method
    await db.insert(mfaMethods).values({
      employeeId,
      type: "TOTP",
      secret,
      isEnabled: false
    });

    return { secret, otpauthUrl };
  }

  /**
   * Verifies initial TOTP code and enables MFA for the account, returning generated recovery codes.
   */
  public static async verifyAndEnableMfa(employeeId: number, token: string): Promise<{ success: boolean; recoveryCodes: string[] }> {
    const [method] = await db
      .select()
      .from(mfaMethods)
      .where(and(eq(mfaMethods.employeeId, employeeId), eq(mfaMethods.type, "TOTP")));

    if (!method) throw new Error("No MFA setup found for this user.");

    const isValidToken = this.verifyTotp(method.secret, token);
    if (!isValidToken) {
      throw new Error("Invalid 6-digit TOTP code.");
    }

    // Enable MFA method
    await db
      .update(mfaMethods)
      .set({ isEnabled: true, lastVerifiedAt: new Date() })
      .where(eq(mfaMethods.id, method.id));

    // Generate Recovery Codes
    const rawCodes = this.generateRecoveryCodes();
    
    // Clear old recovery codes
    await db.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.employeeId, employeeId));

    // Hash and store recovery codes
    for (const code of rawCodes) {
      const codeHash = crypto.createHash("sha256").update(code).digest("hex");
      await db.insert(mfaRecoveryCodes).values({
        employeeId,
        codeHash,
        isUsed: false
      });
    }

    return { success: true, recoveryCodes: rawCodes };
  }

  /**
   * Checks if an employee has MFA enabled.
   */
  public static async isMfaEnabled(employeeId: number): Promise<boolean> {
    const [method] = await db
      .select()
      .from(mfaMethods)
      .where(and(eq(mfaMethods.employeeId, employeeId), eq(mfaMethods.isEnabled, true)));
    return !!method;
  }

  /**
   * Validates a TOTP or Recovery Code for login / step-up auth.
   */
  public static async verifyMfaCode(employeeId: number, code: string): Promise<boolean> {
    const cleanCode = code.trim();

    // 1. Try TOTP token match (6 digits)
    if (/^\d{6}$/.test(cleanCode)) {
      const [method] = await db
        .select()
        .from(mfaMethods)
        .where(and(eq(mfaMethods.employeeId, employeeId), eq(mfaMethods.isEnabled, true)));

      if (method) {
        const isValidTotp = this.verifyTotp(method.secret, cleanCode);
        if (isValidTotp) {
          await db.update(mfaMethods).set({ lastVerifiedAt: new Date() }).where(eq(mfaMethods.id, method.id));
          return true;
        }
      }
    }

    // 2. Try One-Time Recovery Code match
    const codeHash = crypto.createHash("sha256").update(cleanCode).digest("hex");
    const [recoveryCode] = await db
      .select()
      .from(mfaRecoveryCodes)
      .where(and(eq(mfaRecoveryCodes.employeeId, employeeId), eq(mfaRecoveryCodes.codeHash, codeHash), eq(mfaRecoveryCodes.isUsed, false)));

    if (recoveryCode) {
      // Mark recovery code as used (Single Use)
      await db
        .update(mfaRecoveryCodes)
        .set({ isUsed: true })
        .where(eq(mfaRecoveryCodes.id, recoveryCode.id));

      logger.info(`🔐 MFA Recovery Code used by Employee ID: ${employeeId}`);
      return true;
    }

    return false;
  }
}
