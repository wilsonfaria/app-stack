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
