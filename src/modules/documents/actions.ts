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
