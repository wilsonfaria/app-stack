import "dotenv/config";

import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
  // Migrations run as the schema owner, never as the restricted runtime role.
  dbCredentials: { url: process.env.DATABASE_ADMIN_URL ?? process.env.DATABASE_URL! },
  // Policies declared with pgPolicy() in the schema are generated in migrations.
  entities: { roles: false },
  strict: true,
  verbose: true,
});
