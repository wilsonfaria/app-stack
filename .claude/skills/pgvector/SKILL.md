---
name: pgvector
description: Implementa embeddings e busca semântica com PostgreSQL + pgvector no padrão App Stack (tabela de trechos, índice HNSW, worker, filtro de permissão na mesma consulta, troca de modelo). Use quando o usuário falar em busca semântica, RAG, embeddings, similaridade, "perguntar aos documentos" ou trocar o modelo de embeddings.
---

# pgvector

Implementação de referência: [reference.md](reference.md) (fila, worker, schema com HNSW, chunking, job) e a busca
`searchDocuments` em `../novo-modulo/reference.md`. Já existem no projeto: `src/lib/ai/embeddings.ts`,
`src/lib/ai/config.ts`, `src/lib/jobs/queue.ts`, `src/worker/index.ts` e o teste `tests/integration/rls-pgvector.test.ts`.

## Regras

1. **Dimensão fixa** em `src/lib/ai/config.ts` (`EMBEDDING_DIMENSIONS`) e na coluna `vector(N)`.
   Acima de 2000 dimensões o HNSW não indexa `vector`: use `halfvec(N)` e `halfvec_cosine_ops`.
2. **Modelo gravado** em cada linha (`embeddingModel`). A busca filtra pelo modelo atual: vetores de modelos diferentes não se comparam.
3. **Permissão na mesma consulta**: `ownerId` (ou organização) desnormalizado na tabela de trechos, RLS ativo,
   e `where owner = ...` junto do `orderBy(cosineDistance(...))`. Nunca filtre depois do `limit`.
4. `set local hnsw.iterative_scan = relaxed_order` antes da busca filtrada (pgvector ≥ 0.8).
5. **Geração no worker**, nunca na requisição: a action grava o documento como `pending` e envia o job.
   O job é idempotente (apaga os trechos do documento e recria).
6. Lotes de até 64 textos por chamada; timeout; erro marca o documento `failed` e relança para o pg-boss tentar de novo.
7. Provedor: `EMBEDDING_PROVIDER=openai-compatible` + `EMBEDDING_BASE_URL`/`EMBEDDING_MODEL` (OpenAI, Ollama, LiteLLM).
   `fake` serve só para desenvolvimento e testes: não tem semântica.

## Trocar de modelo

1. Mesma dimensão: mude `EMBEDDING_MODEL` e reprocesse todos os documentos (enfileire `embed-document` para cada um).
2. Dimensão diferente: ADR + migração alterando a coluna (recriar o índice) + reprocessar tudo.
   Durante a troca, a busca retorna só o que já foi reprocessado (filtro por modelo).

## Verificar

- Teste de integração em `tests/integration/` provando o isolamento entre usuários e a ordenação.
- `EXPLAIN ANALYZE` da busca com volume realista: precisa usar o índice HNSW.
