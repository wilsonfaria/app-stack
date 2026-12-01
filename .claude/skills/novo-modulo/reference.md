# Referência: módulo completo (exemplo `documents`)

Código real de um módulo que passou em tipos, lint, testes de integração (RLS) e Playwright.
Copie a estrutura trocando nomes e campos. O exemplo inclui upload e fila; remova o que o seu módulo não usar.
Para a parte de embeddings/busca vetorial, veja a skill `pgvector` (`reference.md`).

Migração extra obrigatória para cada tabela com RLS (custom: `pnpm exec drizzle-kit generate --custom --name force_rls_<nome>`):

```sql
ALTER TABLE "<tabela>" FORCE ROW LEVEL SECURITY;
```

E o export no barrel `src/lib/db/schema.ts` (caminho relativo, o drizzle-kit não resolve "@/"):

```ts
export * from "../../modules/<nome>/schema";
```

## Dados e regras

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

### `src/modules/documents/validation.ts`

```ts
import { z } from "zod";

// Shared by the client form (instant feedback) and the Server Action (the real check).
// .strict() rejects unknown fields: the client can never send ownerId, status, etc.
export const createDocumentSchema = z
  .object({
    title: z.string().trim().min(3, "Use pelo menos 3 caracteres.").max(200, "Use no máximo 200 caracteres."),
    content: z
      .string()
      .trim()
      .min(20, "O conteúdo precisa ter pelo menos 20 caracteres.")
      .max(200_000, "O conteúdo passa do limite de 200 mil caracteres."),
  })
  .strict();

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;

export const searchSchema = z.object({
  q: z.string().trim().min(2).max(500),
});

export const deleteDocumentSchema = z.object({ id: z.uuid() }).strict();

export const listDocumentsSchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});

export const PAGE_SIZE = 20;
```

### `src/modules/documents/queries.ts`

```ts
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
```

### `src/modules/documents/actions.ts`

```ts
"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireUser } from "@/lib/auth/session";
import { withUserScope } from "@/lib/db";
import { QUEUES, sendJob } from "@/lib/jobs/queue";
import { logger } from "@/lib/logger";
import { validateUpload } from "@/lib/security/upload";

import { documents } from "./schema";
import { createDocumentSchema, deleteDocumentSchema } from "./validation";

export type ActionResult =
  { ok: true; message: string } | { ok: false; message: string; fieldErrors?: Record<string, string[]> };

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

/**
 * Pattern for every Server Action:
 * 1. requireUser() (authentication + who is acting)
 * 2. Zod parse of the input (never trust the client)
 * 3. ownerId comes from the session, never from the form
 * 4. data access through withUserScope (RLS)
 * 5. generic message to the user, details only in the log
 */
export async function createDocument(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();

  let content = formData.get("content");
  const file = formData.get("file");
  if (file instanceof File && file.size > 0) {
    const check = await validateUpload(file, { maxBytes: MAX_UPLOAD_BYTES, allowed: ["text"] });
    if (!check.ok) return { ok: false, message: check.reason };
    content = new TextDecoder().decode(check.bytes);
  }

  const parsed = createDocumentSchema.safeParse({ title: formData.get("title"), content });
  if (!parsed.success) {
    return { ok: false, message: "Revise os campos destacados.", fieldErrors: parsed.error.flatten().fieldErrors };
  }

  try {
    const [doc] = await withUserScope(user.id, (tx) =>
      tx
        .insert(documents)
        .values({ ...parsed.data, ownerId: user.id })
        .returning({ id: documents.id }),
    );
    if (!doc) throw new Error("Insert returned no row");
    await sendJob(QUEUES.embedDocument, { documentId: doc.id, ownerId: user.id });
    logger.info({ documentId: doc.id, userId: user.id }, "document created");
  } catch (err) {
    logger.error({ err, userId: user.id }, "createDocument failed");
    return { ok: false, message: "Não foi possível salvar o documento. Tente novamente." };
  }

  revalidatePath("/app/documents");
  return { ok: true, message: "Documento enviado. A indexação começa em instantes." };
}

export async function deleteDocument(input: { id: string }): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = deleteDocumentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Documento inválido." };

  const deleted = await withUserScope(user.id, (tx) =>
    tx
      .delete(documents)
      .where(and(eq(documents.id, parsed.data.id), eq(documents.ownerId, user.id)))
      .returning({ id: documents.id }),
  );
  if (deleted.length === 0) return { ok: false, message: "Documento não encontrado." };

  revalidatePath("/app/documents");
  return { ok: true, message: "Documento excluído." };
}
```

### `src/modules/documents/index.ts`

```ts
// Public server API of the documents module.
// Other code imports from "@/modules/documents" (server), "@/modules/documents/actions",
// "@/modules/documents/validation", "@/modules/documents/components" or, in the worker only,
// "@/modules/documents/jobs" (no Next.js/React imports there). Deep imports are blocked by ESLint.
export { getDocumentStats, listDocuments, searchDocuments } from "./queries";
export type { DocumentListItem, SearchHit } from "./queries";
```

## Interface

### `src/app/(app)/app/documents/page.tsx`

```tsx
import type { Metadata } from "next";
import { Suspense } from "react";

import { ErrorState, PageHeader, TableSkeleton } from "@/components/states";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listDocuments, searchDocuments } from "@/modules/documents";
import { CreateDocumentForm, DocumentsTable, SearchForm, SearchResults } from "@/modules/documents/components";
import { listDocumentsSchema, searchSchema } from "@/modules/documents/validation";

export const metadata: Metadata = { title: "Documentos" };

export default function DocumentsPage({ searchParams }: PageProps<"/app/documents">) {
  return (
    <>
      <PageHeader title="Documentos" description="Envie textos e pesquise pelo significado, não só por palavras." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Busca semântica</CardTitle>
              <CardDescription>Usa pgvector com o mesmo controle de acesso dos documentos.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Suspense>
                <SearchForm />
              </Suspense>
              <Suspense fallback={<TableSkeleton rows={3} />}>
                <Search searchParams={searchParams} />
              </Suspense>
            </CardContent>
          </Card>

          <Suspense fallback={<TableSkeleton />}>
            <List searchParams={searchParams} />
          </Suspense>
        </div>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Novo documento</CardTitle>
            <CardDescription>Cole o texto ou envie um arquivo .txt / .md (até 2 MB).</CardDescription>
          </CardHeader>
          <CardContent>
            <CreateDocumentForm />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

type SP = PageProps<"/app/documents">["searchParams"];

async function Search({ searchParams }: { searchParams: SP }) {
  const parsed = searchSchema.safeParse(await searchParams);
  if (!parsed.success) return null;
  const hits = await searchDocuments(parsed.data.q).catch(() => null);
  if (!hits) {
    return <ErrorState description="A busca não está disponível agora. Verifique o provedor de embeddings." />;
  }
  return <SearchResults hits={hits} />;
}

async function List({ searchParams }: { searchParams: SP }) {
  const parsed = listDocumentsSchema.safeParse({ page: (await searchParams).page ?? 1 });
  const data = await listDocuments(parsed.success ? parsed.data.page : 1);
  return <DocumentsTable {...data} />;
}
```

### `src/modules/documents/components/index.ts`

```ts
// UI of the documents module (client and server components).
export { CreateDocumentForm } from "./create-document-form";
export { DocumentsTable } from "./documents-table";
export { SearchForm } from "./search-form";
export { SearchResults } from "./search-results";
```

### `src/modules/documents/components/create-document-form.tsx`

```tsx
"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { createDocument, type ActionResult } from "../actions";

export function CreateDocumentForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(createDocument, null);

  useEffect(() => {
    if (!state) return;
    if (state.ok) {
      toast.success(state.message);
      formRef.current?.reset();
    } else {
      toast.error(state.message);
    }
  }, [state]);

  const errors = state && !state.ok ? state.fieldErrors : undefined;

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="title">Título</Label>
        <Input id="title" name="title" required minLength={3} maxLength={200} aria-invalid={!!errors?.title} />
        {errors?.title && <p className="text-xs text-destructive">{errors.title[0]}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="content">Conteúdo</Label>
        <Textarea id="content" name="content" rows={8} aria-invalid={!!errors?.content} />
        {errors?.content && <p className="text-xs text-destructive">{errors.content[0]}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="file">Ou envie um arquivo</Label>
        <Input id="file" name="file" type="file" accept=".txt,.md,text/plain,text/markdown" />
      </div>
      <Button type="submit" className="w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden />}
        Salvar e indexar
      </Button>
    </form>
  );
}
```

### `src/modules/documents/components/documents-table.tsx`

```tsx
import { FileText } from "lucide-react";
import Link from "next/link";

import { EmptyState } from "@/components/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import type { DocumentListItem } from "../queries";
import { DeleteDocumentButton } from "./delete-document-button";

const statusLabel = {
  pending: { label: "Na fila", variant: "secondary" },
  processing: { label: "Indexando", variant: "info" },
  ready: { label: "Pronto", variant: "success" },
  failed: { label: "Falhou", variant: "destructive" },
} as const;

const dateFmt = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });

export function DocumentsTable({
  items,
  page,
  totalPages,
  total,
}: {
  items: DocumentListItem[];
  page: number;
  totalPages: number;
  total: number;
}) {
  if (total === 0) {
    return (
      <EmptyState
        icon={FileText}
        title="Nenhum documento ainda"
        description="Envie o primeiro documento pelo formulário ao lado. Ele será dividido em trechos e indexado."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Título</TableHead>
              <TableHead className="w-32">Situação</TableHead>
              <TableHead className="hidden w-40 sm:table-cell">Criado em</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">Ações</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((doc) => {
              const status = statusLabel[doc.status];
              return (
                <TableRow key={doc.id}>
                  <TableCell className="max-w-0 truncate font-medium">{doc.title}</TableCell>
                  <TableCell>
                    <Badge variant={status.variant}>{status.label}</Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground tabular-nums sm:table-cell">
                    {dateFmt.format(doc.createdAt)}
                  </TableCell>
                  <TableCell>
                    <DeleteDocumentButton id={doc.id} title={doc.title} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <nav aria-label="Paginação" className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {total.toLocaleString("pt-BR")} documento{total === 1 ? "" : "s"} · página {page} de {totalPages}
        </span>
        <div className="flex gap-2">
          <PageLink page={page - 1} disabled={page <= 1}>
            Anterior
          </PageLink>
          <PageLink page={page + 1} disabled={page >= totalPages}>
            Próxima
          </PageLink>
        </div>
      </nav>
    </div>
  );
}

function PageLink({ page, disabled, children }: { page: number; disabled: boolean; children: React.ReactNode }) {
  if (disabled) {
    return (
      <Button variant="outline" size="sm" disabled>
        {children}
      </Button>
    );
  }
  return (
    <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`?page=${page}`} />}>
      {children}
    </Button>
  );
}
```

### `src/modules/documents/components/delete-document-button.tsx`

```tsx
"use client";

import { Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import { deleteDocument } from "../actions";

/** Destructive actions always ask for confirmation and name what will be removed. */
export function DeleteDocumentButton({ id, title }: { id: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="icon-sm" aria-label={`Excluir ${title}`} />}>
        <Trash2 />
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Excluir documento?</DialogTitle>
          <DialogDescription>
            “{title}” e todos os trechos indexados serão removidos. Esta ação não pode ser desfeita.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancelar</DialogClose>
          <Button
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await deleteDocument({ id });
                if (result.ok) {
                  toast.success(result.message);
                  setOpen(false);
                } else {
                  toast.error(result.message);
                }
              })
            }
          >
            Excluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
```

### `src/modules/documents/components/search-form.tsx`

```tsx
"use client";

import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SearchForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        const next = new URLSearchParams(params);
        if (q) next.set("q", q);
        else next.delete("q");
        startTransition(() => router.push(`?${next.toString()}`));
      }}
    >
      <label htmlFor="q" className="sr-only">
        O que você procura?
      </label>
      <Input
        id="q"
        name="q"
        defaultValue={params.get("q") ?? ""}
        placeholder="Ex.: prazos de entrega do contrato"
        maxLength={500}
      />
      <Button type="submit" variant="secondary" disabled={pending}>
        <Search data-icon="inline-start" aria-hidden />
        Buscar
      </Button>
    </form>
  );
}
```

### `src/modules/documents/components/search-results.tsx`

```tsx
import { SearchX } from "lucide-react";

import { EmptyState } from "@/components/states";

import type { SearchHit } from "../queries";

export function SearchResults({ hits }: { hits: SearchHit[] }) {
  if (hits.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title="Nenhum trecho encontrado"
        description="Tente outras palavras ou envie mais documentos."
      />
    );
  }
  return (
    <ol className="divide-y rounded-lg border">
      {hits.map((hit, i) => (
        <li key={`${hit.documentId}-${i}`} className="space-y-1 p-4">
          <div className="flex items-center justify-between gap-4">
            <p className="font-medium">{hit.title}</p>
            <span className="text-xs text-muted-foreground tabular-nums">{Math.round(hit.score * 100)}% similar</span>
          </div>
          <p className="line-clamp-3 text-sm text-muted-foreground">{hit.snippet}</p>
        </li>
      ))}
    </ol>
  );
}
```

## Testes

### `tests/documents.test.ts`

```ts
import { describe, expect, it } from "vitest";

import { chunkText } from "@/modules/documents/chunking";
import { createDocumentSchema } from "@/modules/documents/validation";

describe("chunkText", () => {
  it("returns a single chunk for short text", () => {
    expect(chunkText("Texto curto.")).toEqual(["Texto curto."]);
  });

  it("returns nothing for blank text", () => {
    expect(chunkText("   \n  ")).toEqual([]);
  });

  it("splits long text with overlap and covers everything", () => {
    const sentence = "Esta é uma frase de teste para o fatiamento. ";
    const text = sentence.repeat(200);
    const chunks = chunkText(text, 500, 100);
    expect(chunks.length).toBeGreaterThan(5);
    expect(chunks.every((c) => c.length <= 500)).toBe(true);
    expect(chunks.at(-1)!.endsWith("fatiamento.")).toBe(true);
  });
});

describe("createDocumentSchema", () => {
  it("rejects extra fields (mass assignment)", () => {
    const result = createDocumentSchema.safeParse({
      title: "Contrato",
      content: "x".repeat(30),
      ownerId: "someone-else",
    });
    expect(result.success).toBe(false);
  });

  it("trims and validates", () => {
    const result = createDocumentSchema.safeParse({ title: "  Contrato  ", content: "y".repeat(30) });
    expect(result.success && result.data.title).toBe("Contrato");
  });
});
```

### `tests/integration/documents-rls.test.ts`

```ts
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
```
