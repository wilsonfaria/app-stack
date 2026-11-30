import pino from "pino";

/**
 * Structured JSON logs (stdout). Coolify/Docker collect them.
 * Sensitive fields are redacted: never log passwords, tokens, cookies or document contents.
 */
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { service: process.env.SERVICE_NAME ?? "app" },
  redact: {
    paths: [
      "password",
      "*.password",
      "token",
      "*.token",
      "secret",
      "*.secret",
      "apiKey",
      "*.apiKey",
      "authorization",
      "*.authorization",
      "cookie",
      "*.cookie",
      "headers.cookie",
      "headers.authorization",
      "content",
      "*.content",
    ],
    censor: "[redacted]",
  },
});
