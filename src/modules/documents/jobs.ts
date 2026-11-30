import "server-only";

import { and, eq } from "drizzle-orm";

import { embed } from "@/lib/ai/embeddings";
import { withUserScope } from "@/lib/db";
import type { JobPayloads, QUEUES } from "@/lib/jobs/queue";
import { logger } from "@/lib/logger";

import { chunkText } from "./chunking";
import { documentChunks, documents } from "./schema";

const BATCH = 64;

/** Worker handler: chunk the document, embed every chunk, store vectors. Idempotent. */
export async function processEmbedDocument({ documentId, ownerId }: JobPayloads[typeof QUEUES.embedDocument]) {
  const doc = await withUserScope(ownerId, async (tx) => {
    const [row] = await tx
      .update(documents)
      .set({ status: "processing", error: null })
      .where(and(eq(documents.id, documentId), eq(documents.ownerId, ownerId)))
      .returning({ id: documents.id, content: documents.content });
    return row;
  });
  if (!doc) {
    logger.warn({ documentId }, "document not found, skipping");
    return;
  }

  try {
    const chunks = chunkText(doc.content);
    const rows: (typeof documentChunks.$inferInsert)[] = [];
    for (let i = 0; i < chunks.length; i += BATCH) {
      const batch = chunks.slice(i, i + BATCH);
      const { vectors, model } = await embed(batch);
      batch.forEach((content, j) =>
        rows.push({ documentId, ownerId, chunkIndex: i + j, content, embedding: vectors[j]!, embeddingModel: model }),
      );
    }

    await withUserScope(ownerId, async (tx) => {
      await tx.delete(documentChunks).where(eq(documentChunks.documentId, documentId));
      if (rows.length) await tx.insert(documentChunks).values(rows);
      await tx.update(documents).set({ status: "ready" }).where(eq(documents.id, documentId));
    });
    logger.info({ documentId, chunks: rows.length }, "document embedded");
  } catch (err) {
    logger.error({ err, documentId }, "embedding failed");
    await withUserScope(ownerId, (tx) =>
      tx
        .update(documents)
        .set({ status: "failed", error: "Falha ao gerar embeddings." })
        .where(eq(documents.id, documentId)),
    );
    throw err; // pg-boss retries
  }
}
