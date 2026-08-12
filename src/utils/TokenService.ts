import jwt, { SignOptions } from "jsonwebtoken";
import crypto from "crypto";
import { ConfigService } from "../config/env";
import { v4 as uuidv4 } from "uuid";

export interface IJwtPayload {
  sub: string;             // Employee internal DB ID
  empId: string;           // Business Employee Code (e.g. ESB-1001)
  email: string;
  tenantId: string;
  tokenVersion: number;
  roles: string[];
  permissions: string[];
  sessionId: string;
  jti: string;
}

export class TokenService {
  private static readonly ACCESS_TOKEN_EXPIRY = "15m";


  /**
   * Generates a short-lived JWT Access Token (15m expiry) containing standard claims.
   */
  public static generateAccessToken(payload: Omit<IJwtPayload, "jti">): string {
    const config = ConfigService.getInstance();
    const jti = uuidv4();
    
    const fullPayload: IJwtPayload = {
      ...payload,
      jti
    };

    const options: SignOptions = {
      expiresIn: this.ACCESS_TOKEN_EXPIRY as any,
      issuer: "one-espark-auth-service",
      audience: "one-espark-api"
    };

    return jwt.sign(fullPayload, config.jwtAccessSecret, options);
  }

  /**
   * Generates a cryptographically secure random Refresh Token string (256-bit entropy).
   */
  public static generateRefreshTokenString(): string {
    return crypto.randomBytes(40).toString("hex");
  }

  /**
   * Hashes a refresh token string using SHA256 before database storage.
   */
  public static hashToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  /**
   * Verifies and decodes a JWT Access Token.
   */
  public static verifyAccessToken(token: string): IJwtPayload {
    const config = ConfigService.getInstance();
    return jwt.verify(token, config.jwtAccessSecret, {
      issuer: "one-espark-auth-service",
      audience: "one-espark-api"
    }) as IJwtPayload;
  }
}
