/**
 * Integration test against a real Postgres + pgvector (docker compose / CI service).
 * Proves the two guarantees the template promises:
 *  1. Row-level security isolates users even if a query forgets the owner filter.
 *  2. Vector search returns the closest chunk.
 */
import { randomUUID } from "node:crypto";

import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const hasDb = !!process.env.DATABASE_URL;
if (!hasDb) console.warn("⚠ DATABASE_URL not set: integration tests SKIPPED. Run `pnpm db:up` first.");

describe.skipIf(!hasDb)("documents + RLS + pgvector", async () => {
  const { db, withUserScope } = await import("@/lib/db");
  const { user } = await import("@/lib/auth/schema");
  const { documentChunks, documents } = await import("@/modules/documents/schema");
  const { embed } = await import("@/lib/ai/embeddings");

  const alice = `test-${randomUUID()}`;
  const bob = `test-${randomUUID()}`;

  beforeAll(async () => {
    await db.insert(user).values([
      { id: alice, name: "Alice", email: `${alice}@test.local` },
      { id: bob, name: "Bob", email: `${bob}@test.local` },
    ]);
  });

  afterAll(async () => {
    await db.delete(user).where(eq(user.id, alice));
    await db.delete(user).where(eq(user.id, bob));
  });

  it("isolates documents per user", async () => {
    await withUserScope(alice, (tx) =>
      tx.insert(documents).values({ ownerId: alice, title: "Segredo da Alice", content: "conteúdo privado" }),
    );

    const asAlice = await withUserScope(alice, (tx) => tx.select().from(documents));
    const asBob = await withUserScope(bob, (tx) => tx.select().from(documents));
    const unscoped = await db.select().from(documents);

    expect(asAlice.map((d) => d.title)).toContain("Segredo da Alice");
    expect(asBob).toHaveLength(0);
    expect(unscoped).toHaveLength(0); // FORCE RLS: forgetting withUserScope returns nothing
  });

  it("blocks writing rows for another user", async () => {
    await expect(
      withUserScope(bob, (tx) => tx.insert(documents).values({ ownerId: alice, title: "Forjado", content: "x" })),
    ).rejects.toThrow();
  });

  it("finds the nearest chunk with pgvector", async () => {
    const texts = ["prazo de entrega do contrato", "receita de bolo de cenoura", "política de férias"];
    const { vectors, model } = await embed(texts);

    await withUserScope(alice, async (tx) => {
      const [doc] = await tx
        .insert(documents)
        .values({ ownerId: alice, title: "Vetores", content: texts.join("\n") })
        .returning({ id: documents.id });
      await tx.insert(documentChunks).values(
        texts.map((content, i) => ({
          documentId: doc!.id,
          ownerId: alice,
          chunkIndex: i,
          content,
          embedding: vectors[i]!,
          embeddingModel: model,
        })),
      );
    });

    // Query with the exact vector of the second text: it must come first.
    const target = vectors[1]!;
    const rows = await withUserScope(alice, (tx) =>
      tx
        .select({ content: documentChunks.content })
        .from(documentChunks)
        .orderBy(sql`${documentChunks.embedding} <=> ${JSON.stringify(target)}::vector`)
        .limit(1),
    );
    expect(rows[0]?.content).toBe("receita de bolo de cenoura");
  });
});
