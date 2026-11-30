import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

/**
 * Single source of truth for environment variables.
 * The app fails at startup when a required variable is missing or invalid.
 * Server values never reach the browser: only NEXT_PUBLIC_* are exposed.
 */
export const env = createEnv({
  server: {
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    // 32 bytes, base64. Used by lib/security/crypto.ts for field-level encryption.
    ENCRYPTION_KEY: z.string().refine((v) => Buffer.from(v, "base64").length === 32, {
      message: "ENCRYPTION_KEY must be 32 bytes encoded as base64",
    }),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info"),

    // Embeddings: any OpenAI-compatible /v1/embeddings endpoint (OpenAI, Ollama, LiteLLM...).
    // "fake" produces deterministic vectors so the template works without an API key.
    EMBEDDING_PROVIDER: z.enum(["fake", "openai-compatible"]).default("fake"),
    EMBEDDING_BASE_URL: z.url().default("https://api.openai.com/v1"),
    EMBEDDING_API_KEY: z.string().optional(),
    EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),

    // Optional bot protection (Cloudflare Turnstile). Enabled only when both keys exist.
    TURNSTILE_SECRET_KEY: z.string().optional(),
  },
  client: {
    NEXT_PUBLIC_APP_NAME: z.string().default("App Stack"),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  },
  experimental__runtimeEnv: {
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
  },
  // Docker image builds and lint run without secrets.
  skipValidation: !!process.env.SKIP_ENV_VALIDATION,
  emptyStringAsUndefined: true,
});
