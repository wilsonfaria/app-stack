// Barrel with every table. drizzle.config.ts and the db client read from here.
// Each module owns its tables; add new modules below, e.g.:
//   export * from "../../modules/indicators/schema";
// Relative paths on purpose: drizzle-kit does not resolve the "@/" alias.
export * from "../auth/schema";
