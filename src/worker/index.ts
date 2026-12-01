/**
 * Background worker: long tasks (embeddings, imports, reports) run here, outside the web request.
 * Run with: pnpm worker   (dev: pnpm dev:all)
 * Node is started with --conditions=react-server so "server-only" modules can be imported.
 * Import only a module's `jobs` entry here: the worker must not pull in Next.js or React.
 */
import { getQueue, QUEUES } from "@/lib/jobs/queue";
import { logger } from "@/lib/logger";

async function main() {
  const boss = await getQueue();

  // Register handlers here. Example (see .claude/skills/pgvector/reference.md):
  // await boss.work<{ documentId: string; ownerId: string }>(QUEUES.embedDocument, { batchSize: 1 }, async ([job]) => {
  //   if (job) await processEmbedDocument(job.data);
  // });

  logger.info({ queues: Object.values(QUEUES) }, "worker started");

  const shutdown = async (signal: string) => {
    logger.info({ signal }, "worker stopping");
    await boss.stop({ graceful: true, timeout: 30_000 });
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((err) => {
  logger.fatal({ err }, "worker crashed");
  process.exit(1);
});
