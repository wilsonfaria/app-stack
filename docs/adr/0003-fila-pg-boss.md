# 0003 — Fila e worker com pg-boss

- Status: aceita
- Data: 2026-11-30

## Contexto

Importar documentos e gerar embeddings não cabe numa requisição web.

## Decisão

pg-boss (fila sobre o Postgres) e um processo `worker` separado (`src/worker`), publicado como segundo
container no Coolify a partir do mesmo Dockerfile (target `worker`).

## Consequências

- Sem Redis. Retentativas, agendamento e deduplicação vêm do pg-boss.
- O worker não importa Next.js/React: cada módulo expõe tarefas em `jobs.ts`.
- Se o volume de jobs crescer muito (milhares/s), reavaliar uma fila dedicada.
