import "server-only";

import { and, cosineDistance, count, desc, eq, sql } from "drizzle-orm";

import { embed } from "@/lib/ai/embeddings";
import { requireUser } from "@/lib/auth/session";
import { withUserScope } from "@/lib/db";

import { documentChunks, documents } from "./schema";
import { PAGE_SIZE } from "./validation";

// Public DTOs: only the fields the UI needs (never the full row).
export type DocumentListItem = {
  id: string;
  title: string;
  status: "pending" | "processing" | "ready" | "failed";
  createdAt: Date;
};

export type SearchHit = {
  documentId: string;
  title: string;
  snippet: string;
  score: number;
};

export async function listDocuments(page = 1) {
  const user = await requireUser();
  return withUserScope(user.id, async (tx) => {
    const [rows, [total]] = await Promise.all([
      tx
        .select({ id: documents.id, title: documents.title, status: documents.status, createdAt: documents.createdAt })
        .from(documents)
        .where(eq(documents.ownerId, user.id))
        .orderBy(desc(documents.createdAt))
        .limit(PAGE_SIZE)
        .offset((page - 1) * PAGE_SIZE),
      tx.select({ value: count() }).from(documents).where(eq(documents.ownerId, user.id)),
    ]);
    const totalCount = total?.value ?? 0;
    return {
      items: rows satisfies DocumentListItem[],
      page,
      totalPages: Math.max(1, Math.ceil(totalCount / PAGE_SIZE)),
      total: totalCount,
    };
  });
}

export async function getDocumentStats() {
  const user = await requireUser();
  return withUserScope(user.id, async (tx) => {
    const [byStatus, [chunks]] = await Promise.all([
      tx
        .select({ status: documents.status, value: count() })
        .from(documents)
        .where(eq(documents.ownerId, user.id))
        .groupBy(documents.status),
      tx.select({ value: count() }).from(documentChunks).where(eq(documentChunks.ownerId, user.id)),
    ]);
    const get = (s: DocumentListItem["status"]) => byStatus.find((r) => r.status === s)?.value ?? 0;
    return {
      total: byStatus.reduce((acc, r) => acc + r.value, 0),
      ready: get("ready"),
      inProgress: get("pending") + get("processing"),
      failed: get("failed"),
      chunks: chunks?.value ?? 0,
    };
  });
}

/**
 * Semantic search. The owner filter runs inside the same query as the vector
 * ordering (and RLS enforces it again), so results never leak across users.
 */
export async function searchDocuments(query: string, limit = 8): Promise<SearchHit[]> {
  const user = await requireUser();
  const {
    vectors: [queryVector],
    model,
  } = await embed([query]);
  if (!queryVector) return [];

  return withUserScope(user.id, async (tx) => {
    // pgvector >= 0.8: keep scanning the HNSW index until enough rows pass the filters.
    await tx.execute(sql`set local hnsw.iterative_scan = relaxed_order`);
    const distance = cosineDistance(documentChunks.embedding, queryVector);
    const rows = await tx
      .select({
        documentId: documentChunks.documentId,
        title: documents.title,
        snippet: sql<string>`left(${documentChunks.content}, 280)`,
        distance,
      })
      .from(documentChunks)
      .innerJoin(documents, eq(documents.id, documentChunks.documentId))
      .where(and(eq(documentChunks.ownerId, user.id), eq(documentChunks.embeddingModel, model)))
      .orderBy(distance)
      .limit(limit);
    return rows.map((r) => ({
      documentId: r.documentId,
      title: r.title,
      snippet: r.snippet,
      score: Math.max(0, 1 - Number(r.distance)),
    }));
  });
}
