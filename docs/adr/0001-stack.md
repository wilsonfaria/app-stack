# 0001 — Stack padrão para aplicações

- Status: aceita
- Data: 2026-11-30

## Contexto

Precisamos de uma base única para sistemas com login, cadastros, dashboards e busca semântica
(Plataforma de Governança, indicadores, intranet). Sites e blogs ficam na stack Astro, separada.

## Decisão

TypeScript estrito, Node.js LTS, Next.js (App Router, Cache Components), PostgreSQL + pgvector, Drizzle,
Zod, Tailwind + shadcn/ui, Better Auth, pg-boss, Vitest + Playwright, pnpm, Docker + Coolify + Traefik.
Arquitetura em monólito modular (`src/modules/<assunto>`).

## Consequências

- Um único banco para dados, vetores, sessões, rate limit e fila: menos serviços para operar.
- Redis, API separada e microsserviços entram só com necessidade registrada em novo ADR.
- Versões fixadas no `package.json` e atualizadas pelo Renovate com o CI verde.
