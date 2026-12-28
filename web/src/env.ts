import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().url("DATABASE_URL debe ser una URL válida de PostgreSQL"),
  AUTH_SECRET: z.string().min(32, "AUTH_SECRET debe tener al menos 32 caracteres"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url("NEXT_PUBLIC_SUPABASE_URL debe ser una URL válida de Supabase"),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20, "SUPABASE_SERVICE_ROLE_KEY debe ser válida"),
  SUPABASE_STORAGE_BUCKET: z.string().min(1).default("flyers"),
  EXPO_ACCESS_TOKEN: z.string().optional(),
  NEXT_PUBLIC_APK_DOWNLOAD_URL: z.string().url().optional(),
  MOBILE_LATEST_NATIVE_VERSION: z.string().min(1).default("1.0.0"),
  MOBILE_MIN_NATIVE_VERSION: z.string().min(1).default("1.0.0"),
  MOBILE_UPDATE_MESSAGE: z.string().optional(),
});

function validateEnv() {
  if (process.env.SKIP_ENV_VALIDATION === "true") {
    return process.env as unknown as z.infer<typeof envSchema>;
  }
  return envSchema.parse(process.env);
}

export const env = validateEnv();
