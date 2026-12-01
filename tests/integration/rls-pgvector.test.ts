/**
 * Integration test against a real Postgres + pgvector (docker compose / CI service).
 * Proves the guarantees every module relies on, using a throwaway table with the same
 * setup a module gets (pgPolicy + FORCE RLS + runtime role):
 *  1. withUserScope + RLS isolate users, even if a query forgets the owner filter.
 *  2. A user cannot write rows owned by someone else.
 *  3. pgvector is installed and orders by cosine distance.
 * Runs as the restricted app_runtime role (DATABASE_URL); the table is created as admin.
 */
import { randomUUID } from "node:crypto";

import { sql } from "drizzle-orm";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const hasDb = !!process.env.DATABASE_URL && !!process.env.DATABASE_ADMIN_URL;
if (!hasDb) console.warn("⚠ DATABASE_URL/DATABASE_ADMIN_URL not set: integration tests SKIPPED. Run `pnpm db:up`.");

const table = `rls_probe_${randomUUID().replace(/-/g, "").slice(0, 12)}`;

describe.skipIf(!hasDb)("RLS + pgvector (runtime role)", async () => {
  const { db, withUserScope } = await import("@/lib/db");
  const admin = postgres(process.env.DATABASE_ADMIN_URL!, { max: 1, onnotice: () => {} });
  const t = sql.identifier(table);
  const alice = `alice-${randomUUID()}`;
  const bob = `bob-${randomUUID()}`;

  beforeAll(async () => {
    // Same shape a module migration produces.
    await admin.unsafe(`
      CREATE TABLE "${table}" (
        id serial PRIMARY KEY,
        owner_id text NOT NULL,
        title text NOT NULL,
        embedding vector(3)
      );
      ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;
      ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY;
      CREATE POLICY owner_only ON "${table}" FOR ALL
        USING (owner_id = current_setting('app.user_id', true))
        WITH CHECK (owner_id = current_setting('app.user_id', true));
      GRANT SELECT, INSERT, UPDATE, DELETE ON "${table}" TO app_runtime;
      GRANT USAGE ON SEQUENCE "${table}_id_seq" TO app_runtime;
    `);
  });

  afterAll(async () => {
    await admin.unsafe(`DROP TABLE IF EXISTS "${table}"`);
    await admin.end();
  });

  it("connects as a role that cannot bypass RLS", async () => {
    const [role] = await db.execute<{ rolsuper: boolean; rolbypassrls: boolean }>(
      sql`select rolsuper, rolbypassrls from pg_roles where rolname = current_user`,
    );
    expect(role).toEqual({ rolsuper: false, rolbypassrls: false });
  });

  it("isolates rows per user", async () => {
    await withUserScope(alice, (tx) =>
      tx.execute(sql`insert into ${t} (owner_id, title) values (${alice}, 'Segredo da Alice')`),
    );

    const asAlice = await withUserScope(alice, (tx) => tx.execute(sql`select title from ${t}`));
    const asBob = await withUserScope(bob, (tx) => tx.execute(sql`select title from ${t}`));
    const unscoped = await db.execute(sql`select title from ${t}`);

    expect(asAlice.map((r) => r.title)).toContain("Segredo da Alice");
    expect(asBob).toHaveLength(0);
    expect(unscoped).toHaveLength(0); // forgetting withUserScope returns nothing
  });

  it("blocks writing rows for another user", async () => {
    await expect(
      withUserScope(bob, (tx) => tx.execute(sql`insert into ${t} (owner_id, title) values (${alice}, 'Forjado')`)),
    ).rejects.toThrow();
  });

  it("orders by cosine distance with pgvector", async () => {
    await withUserScope(alice, async (tx) => {
      await tx.execute(sql`insert into ${t} (owner_id, title, embedding) values
        (${alice}, 'norte', '[0,1,0]'), (${alice}, 'leste', '[1,0,0]'), (${alice}, 'quase-leste', '[0.9,0.1,0]')`);
    });
    const rows = await withUserScope(alice, (tx) =>
      tx.execute<{ title: string }>(
        sql`select title from ${t} where embedding is not null order by embedding <=> '[1,0,0]'::vector limit 2`,
      ),
    );
    expect(rows.map((r) => r.title)).toEqual(["leste", "quase-leste"]);
  });
});
