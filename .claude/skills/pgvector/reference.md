# Referência: embeddings + busca semântica (exemplo `documents`)

Fluxo: a action grava o documento como `pending` e envia um job → o worker divide em trechos, gera os
embeddings e grava em `document_chunks` → a busca ordena por distância de cosseno filtrando pelo dono
**na mesma consulta**. Infraestrutura já presente no template: `src/lib/ai/embeddings.ts`,
`src/lib/ai/config.ts`, `src/lib/jobs/queue.ts`, `src/worker/index.ts`, `withUserScope`.

Tabelas, validação, actions e telas: veja `.claude/skills/novo-modulo/reference.md`.

## 1. Registrar a fila (`src/lib/jobs/queue.ts`)

```ts
export const QUEUES = {
  embedDocument: "embed-document",
} as const;

export type JobPayloads = {
  [QUEUES.embedDocument]: { documentId: string; ownerId: string };
};
```

## 2. Registrar o handler (`src/worker/index.ts`, dentro de `main()`)

```ts
import { processEmbedDocument } from "@/modules/documents/jobs";

await boss.work<{ documentId: string; ownerId: string }>(QUEUES.embedDocument, { batchSize: 1 }, async ([job]) => {
  if (job) await processEmbedDocument(job.data);
});
```

## 3. Código do módulo

### `src/modules/documents/schema.ts`

```ts
import { sql } from "drizzle-orm";
import { index, integer, pgEnum, pgPolicy, pgTable, text, timestamp, uuid, vector } from "drizzle-orm/pg-core";

import { EMBEDDING_DIMENSIONS } from "../../lib/ai/config";
import { user } from "../../lib/auth/schema";

// Row-level security: a row is visible only when app.user_id (set by withUserScope) matches.
const ownerOnly = sql`owner_id = current_setting('app.user_id', true)`;

export const documentStatus = pgEnum("document_status", ["pending", "processing", "ready", "failed"]);

export const documents = pgTable(
  "documents",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text().notNull(),
    content: text().notNull(),
    status: documentStatus().notNull().default("pending"),
    error: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    index("documents_owner_created_idx").on(t.ownerId, t.createdAt.desc()),
    pgPolicy("documents_owner_only", { for: "all", using: ownerOnly, withCheck: ownerOnly }),
  ],
);

export const documentChunks = pgTable(
  "document_chunks",
  {
    id: uuid().primaryKey().defaultRandom(),
    documentId: uuid()
      .notNull()
      .references(() => documents.id, { onDelete: "cascade" }),
    // Denormalized on purpose: the vector search filters by owner in the same query.
    ownerId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    chunkIndex: integer().notNull(),
    content: text().notNull(),
    embedding: vector({ dimensions: EMBEDDING_DIMENSIONS }).notNull(),
    // Model that produced the vector. Vectors from different models are not comparable.
    embeddingModel: text().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("document_chunks_document_idx").on(t.documentId),
    index("document_chunks_owner_idx").on(t.ownerId),
    index("document_chunks_embedding_hnsw_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
    pgPolicy("document_chunks_owner_only", { for: "all", using: ownerOnly, withCheck: ownerOnly }),
  ],
);

export type Document = typeof documents.$inferSelect;
export type DocumentChunk = typeof documentChunks.$inferSelect;
```

### `src/modules/documents/chunking.ts`

```ts
/**
 * Splits text into overlapping chunks on paragraph/sentence boundaries.
 * Sizes are in characters (~4 chars per token for Portuguese/English).
 */
export function chunkText(text: string, maxChars = 1500, overlap = 200): string[] {
  const clean = text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length) {
    let end = Math.min(start + maxChars, clean.length);
    if (end < clean.length) {
      const window = clean.slice(start, end);
      const breakAt = Math.max(window.lastIndexOf("\n\n"), window.lastIndexOf(". "), window.lastIndexOf("\n"));
      if (breakAt > maxChars * 0.5) end = start + breakAt + 1;
    }
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks.filter(Boolean);
}
```

### `src/modules/documents/jobs.ts`

```ts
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
```

A busca está em `searchDocuments`, em `.claude/skills/novo-modulo/reference.md` (`queries.ts`).
