import dotenv from "dotenv";
import Joi from "joi";

dotenv.config();

const envSchema = Joi.object({
  PORT: Joi.number().default(5000),
  NODE_ENV: Joi.string().valid("development", "staging", "production", "test").default("development"),
  SUPABASE_URL: Joi.string().default("postgresql://postgres:postgres@localhost:5432/hrms_db"),
  JWT_ACCESS_SECRET: Joi.string().default("hrms_access_secret_key_super_secure_992182!"),
  JWT_REFRESH_SECRET: Joi.string().default("hrms_refresh_secret_key_super_secure_992182!"),
  ALLOWED_ORIGINS: Joi.string().default("http://localhost:3000,http://localhost:5173"),
  GEMINI_API_KEY: Joi.string().allow("").optional()
}).unknown(true);

const { error, value: parsedEnv } = envSchema.validate(process.env);
if (error) {
  throw new Error(`Environment configuration error: ${error.message}`);
}

export class ConfigService {
  private static instance: ConfigService;

  public readonly port: number = Number(parsedEnv.PORT);
  public readonly nodeEnv: string = parsedEnv.NODE_ENV;
  public readonly supabaseUrl: string = parsedEnv.SUPABASE_URL;
  public readonly jwtAccessSecret: string = parsedEnv.JWT_ACCESS_SECRET;
  public readonly jwtRefreshSecret: string = parsedEnv.JWT_REFRESH_SECRET;
  public readonly allowedOrigins: string[] = typeof parsedEnv.ALLOWED_ORIGINS === "string" 
    ? parsedEnv.ALLOWED_ORIGINS.split(",") 
    : ["http://localhost:3000", "http://localhost:5173"];
  public readonly geminiApiKey: string = parsedEnv.GEMINI_API_KEY || "";

  private constructor() {}

  public static getInstance(): ConfigService {
    if (!ConfigService.instance) {
      ConfigService.instance = new ConfigService();
    }
    return ConfigService.instance;
  }
}
