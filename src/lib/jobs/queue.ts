import "server-only";

import { PgBoss } from "pg-boss";

import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Job queue on Postgres (pg-boss): no Redis needed.
 * The Next app only sends jobs; src/worker processes them.
 */
export const QUEUES = {
  embedDocument: "embed-document",
} as const;

export type JobPayloads = {
  [QUEUES.embedDocument]: { documentId: string; ownerId: string };
};

const globalForQueue = globalThis as unknown as { boss?: Promise<PgBoss> };

export function getQueue(): Promise<PgBoss> {
  globalForQueue.boss ??= (async () => {
    const boss = new PgBoss({ connectionString: env.DATABASE_URL, max: 3 });
    boss.on("error", (err) => logger.error({ err }, "pg-boss error"));
    await boss.start();
    for (const name of Object.values(QUEUES)) await boss.createQueue(name);
    return boss;
  })();
  return globalForQueue.boss;
}

export async function sendJob<Q extends keyof JobPayloads>(queue: Q, data: JobPayloads[Q]) {
  const boss = await getQueue();
  return boss.send(queue, data, { retryLimit: 3, retryBackoff: true });
}
