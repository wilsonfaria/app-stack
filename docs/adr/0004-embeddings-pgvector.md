# 0004 — Embeddings com pgvector

- Status: aceita
- Data: 2026-11-30

## Decisão

- Coluna `vector(1536)` com índice HNSW (`vector_cosine_ops`), dimensão em `src/lib/ai/config.ts`.
- Cada trecho grava o modelo que o gerou (`embedding_model`); a busca filtra pelo modelo atual.
- Provedor compatível com a API OpenAI (`/v1/embeddings`), configurável por variável; `fake` para dev/teste.
- Permissão (`owner_id`) desnormalizada nos trechos, com RLS, e aplicada na mesma consulta da busca.
- `hnsw.iterative_scan = relaxed_order` para buscas filtradas (pgvector ≥ 0.8).

## Consequências

- Trocar para um modelo de outra dimensão exige migração e reprocessamento (skill `pgvector`).
- Acima de 2000 dimensões, usar `halfvec`.
