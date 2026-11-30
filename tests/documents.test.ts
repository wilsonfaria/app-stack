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
