import { createHash } from "node:crypto";

import { env } from "@/lib/env";
import { EMBEDDING_DIMENSIONS } from "./config";

export type EmbeddingResult = { vectors: number[][]; model: string };

/**
 * Deterministic pseudo-embedding for development and tests.
 * Similar texts do NOT get similar vectors: use a real provider to evaluate search quality.
 */
function fakeEmbedding(text: string): number[] {
  const out = new Array<number>(EMBEDDING_DIMENSIONS);
  let seed = createHash("sha256").update(text).digest();
  for (let i = 0; i < EMBEDDING_DIMENSIONS; i++) {
    if (i % 32 === 0 && i > 0) seed = createHash("sha256").update(seed).digest();
    out[i] = (seed[i % 32]! / 255) * 2 - 1;
  }
  const norm = Math.hypot(...out);
  return out.map((v) => v / norm);
}

export async function embed(texts: string[]): Promise<EmbeddingResult> {
  if (env.EMBEDDING_PROVIDER === "fake") {
    return { vectors: texts.map(fakeEmbedding), model: "fake-sha256" };
  }

  const res = await fetch(`${env.EMBEDDING_BASE_URL}/embeddings`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(env.EMBEDDING_API_KEY ? { authorization: `Bearer ${env.EMBEDDING_API_KEY}` } : {}),
    },
    body: JSON.stringify({ model: env.EMBEDDING_MODEL, input: texts, dimensions: EMBEDDING_DIMENSIONS }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) throw new Error(`Embedding provider returned ${res.status}`);

  const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
  const vectors = json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  if (vectors.some((v) => v.length !== EMBEDDING_DIMENSIONS)) {
    throw new Error(`Embedding size mismatch: expected ${EMBEDDING_DIMENSIONS}`);
  }
  return { vectors, model: env.EMBEDDING_MODEL };
}
