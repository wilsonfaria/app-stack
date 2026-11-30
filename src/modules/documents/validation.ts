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
