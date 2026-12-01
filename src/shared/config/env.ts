import { z } from "zod";

/**
 * Validated application configuration.
 * Reads from process.env once at import time and fails fast on invalid values,
 * so misconfiguration is caught at startup instead of at runtime.
 */
const envSchema = z.object({
  APP_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3100"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  DATABASE_URL: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
  SESSION_SECRET: z.string().min(32).optional(),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(
  source: Record<string, string | undefined> = process.env,
): AppConfig {
  // Blank lines in a .env file (for example "RESEND_API_KEY=") arrive as empty
  // strings. Treat them as not set, so optional settings don't fail validation.
  const withoutBlanks = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""),
  );
  const parsed = envSchema.safeParse(withoutBlanks);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid configuration: ${issues}`);
  }
  return parsed.data;
}
