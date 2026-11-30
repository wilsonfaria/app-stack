import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { db } from "@/lib/db";
import { logger } from "@/lib/logger";

/** Health check for Docker/Coolify. Returns 503 when the database is unreachable. */
export async function GET() {
  await connection();
  try {
    await db.execute(sql`select 1`);
    return Response.json({ status: "ok" }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    logger.error({ err }, "health check failed");
    return Response.json({ status: "error" }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}
