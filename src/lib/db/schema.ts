// Barrel with every table. drizzle.config.ts and the db client read from here.
// Each module owns its tables; add new modules below.
// Relative paths on purpose: drizzle-kit does not resolve the "@/" alias.
export * from "../auth/schema";
export * from "../../modules/documents/schema";
