<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Padrão de desenvolvimento — App Stack

Este repositório nasceu do template **App Stack** (aplicações com login, cadastros, dashboards e busca semântica).
As regras abaixo são obrigatórias para pessoas e agentes. O CI verifica as que podem ser verificadas.

## Stack (não troque sem um ADR em `docs/adr/`)

| Camada              | Escolha                                                                       |
| ------------------- | ----------------------------------------------------------------------------- |
| Linguagem / runtime | TypeScript estrito · Node.js Active LTS (`.nvmrc`) · pnpm                     |
| Aplicação           | Next.js (App Router, Cache Components, Server Actions) · React                |
| UI                  | Tailwind CSS · shadcn/ui (Base UI) · tokens em `src/styles/tokens.css`        |
| Dados               | PostgreSQL + pgvector · Drizzle ORM · migrações SQL versionadas em `drizzle/` |
| Autenticação        | Better Auth (e-mail/senha, sessão em cookie httpOnly, rate limit no Postgres) |
| Fila / worker       | pg-boss (fila no próprio Postgres) · `src/worker`                             |
| Validação           | Zod (formulário e servidor usam o mesmo schema)                               |
| Testes              | Vitest (unidade + integração com Postgres real) · Playwright (jornadas)       |
| Deploy              | Docker · Coolify · Traefik                                                    |

## Comandos

```bash
pnpm dev:all        # web + worker
pnpm check          # tipos + lint + formatação + testes  (rode antes de concluir qualquer tarefa)
pnpm build          # build de produção
pnpm db:generate    # gera migração a partir do schema
pnpm db:migrate     # aplica migrações (usa DATABASE_ADMIN_URL)
pnpm test:e2e       # Playwright
```

**Uma tarefa só está pronta quando `pnpm check` e `pnpm build` passam.** Nunca altere um teste só para fazê-lo passar.

## Arquitetura: monólito modular

```
src/
  app/                 rotas e páginas (apresentação; sem regra de negócio)
  components/ui/       shadcn/ui (pode customizar)
  components/          componentes compartilhados (estados de tela, tema)
  lib/                 infraestrutura: env, db, auth, logger, segurança, fila, IA
  modules/<nome>/      um assunto de negócio por pasta
    schema.ts          tabelas Drizzle do módulo
    validation.ts      schemas Zod (públicos)
    queries.ts         leituras (server-only, sempre via requireUser + withUserScope)
    actions.ts         Server Actions (mutações)
    jobs.ts            tarefas do worker (sem Next/React)
    components/        UI do módulo
    index.ts           API pública do servidor
  worker/              processo separado para tarefas longas
```

- Fora de um módulo, importe só `@/modules/<nome>`, `/actions`, `/validation`, `/components` ou `/jobs`. O ESLint bloqueia o resto.
- `lib/` não importa de `modules/`.
- O template não traz módulo de negócio. Novo módulo: use a skill **novo-modulo**, que tem um exemplo completo
  em `.claude/skills/novo-modulo/reference.md`.
- API REST separada, Redis, microsserviços: só com necessidade concreta registrada em ADR.

## Regras obrigatórias

### Código

- Código, nomes e commits em **inglês**. Interface, mensagens ao usuário e documentação de negócio em **português**.
- TypeScript estrito. `any` exige comentário `// eslint-disable-next-line ... -- motivo`.
- Variáveis de ambiente só via `env` de `@/lib/env` (validado). Nunca `process.env` solto (o ESLint bloqueia).
- Server Components por padrão; `"use client"` só onde há interação.
- Com Cache Components, leitura de cookies/headers/sessão fica **dentro de `<Suspense>`**.

### Dados

- Mudança de banco **somente por migração** (`pnpm db:generate`, revisar o SQL, commitar).
- O app conecta como `app_runtime` (sem superusuário). Migrações usam o admin.
- Tabelas com dados de usuário têm **RLS** (`pgPolicy` + `FORCE`) e toda consulta passa por `withUserScope(userId, ...)`.
- Listagens que podem crescer são **paginadas**. Índices conforme as consultas reais.
- SQL sempre parametrizado (`sql\`...\``ou query builder).`sql.raw` é proibido.
- pgvector: dimensão fixa na coluna, modelo gravado em cada vetor, filtro de permissão **na mesma consulta** da busca.

### Segurança (checklist completo em `docs/security-checklist.md`)

- Toda Server Action, Route Handler e query privada começa com `requireUser()`.
- Toda entrada é validada com Zod `.strict()` no servidor. `ownerId`, `role` e status vêm da sessão/servidor, nunca do formulário.
- Respostas devolvem DTOs com os campos necessários, nunca a linha inteira.
- Segredos só no servidor (`.env`, Coolify). Nada de chave em `NEXT_PUBLIC_*`.
- Logs com `logger` (pino). Nunca registrar senha, token, cookie ou conteúdo de documento.
- Upload: `validateUpload()` (tamanho + tipo pelo conteúdo). Redirect: `safeRedirectPath()`.

### Interface (sistema visual em `/design`)

- Use os componentes de `components/ui` e as cores **semânticas** (`primary`, `muted`, `success`...). Nada de cor solta.
- Toda tela trata **carregando, vazio, erro e sucesso** (`components/states.tsx`).
- Responsivo (celular → desktop), foco visível, rótulo em todo campo, contraste AA.
- Ações destrutivas pedem confirmação e dizem o que será removido.
- Textos curtos, em português simples, com verbos objetivos ("Salvar", "Excluir documento").
- Novo componente visual entra na página `/design`.

## Skills deste repositório (`.claude/skills/`)

| Skill                         | Quando usar                                           |
| ----------------------------- | ----------------------------------------------------- |
| `novo-modulo`                 | Criar um módulo de negócio completo no padrão         |
| `interface`                   | Criar ou revisar telas com o sistema visual           |
| `pgvector`                    | Embeddings, busca semântica, troca de modelo          |
| `deploy-coolify`              | Publicar, configurar variáveis, backup e restauração  |
| `pre-lancamento`              | Revisão de segurança antes de publicar (20 itens)     |
| `grill-me` / `grilling`       | Questionar um plano até não sobrar suposição          |
| `vercel-react-best-practices` | Performance React/Next                                |
| `vercel-composition-patterns` | Arquitetura de componentes                            |
| `web-design-guidelines`       | Auditoria de UI/acessibilidade depois de criar a tela |

Plugins do time (em `.claude/settings.json`, instalados ao confiar na pasta): Superpowers, Anthropic example-skills
(frontend-design, skill-creator, mcp-builder), Trail of Bits (insecure-defaults, differential-review,
supply-chain-risk-auditor, static-analysis, sharp-edges), Humanizer e Cartographer.

Estratégia de modelos: sessão principal no modelo escolhido, **advisor Opus** (`advisorModel`) e **subagentes Haiku**
(`CLAUDE_CODE_SUBAGENT_MODEL`). Para tarefas de código pesadas em subagente, peça explicitamente outro modelo.
