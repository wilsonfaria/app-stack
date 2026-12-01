# App Stack

Template para aplicações web com login, cadastros, dashboards e busca semântica.
**Next.js · TypeScript · PostgreSQL + pgvector · Drizzle · Better Auth · shadcn/ui · pg-boss · Docker/Coolify.**

## Começar um projeto novo

Requisitos: Node.js 24+, Git, Docker Desktop rodando. O pnpm é instalado pelo script, se faltar.

```bash
git clone https://github.com/wilsonfaria/app-stack.git meu-projeto
cd meu-projeto
node scripts/setup.mjs
```

O script:

1. pergunta o nome do projeto e a URL do **repositório novo** (ou cria um privado com o `gh`);
2. apaga o histórico do template e cria um git novo apontando só para o repositório novo.
   O template fica como remote `template` **com push desativado**: ele nunca é alterado;
3. gera o `.env` com segredos aleatórios e uma porta livre para o Postgres;
4. instala os pacotes, sobe o Postgres + pgvector no Docker e aplica as migrações;
5. roda tipos, lint, formatação e testes;
6. faz o primeiro commit e o push para o repositório novo.

Depois: `pnpm dev:all` e abra http://localhost:3000.

Colegas que clonarem o **projeto** rodam o mesmo `node scripts/setup.mjs` (ou `pnpm run setup`): ele só prepara
o ambiente (.env, pacotes, banco, migrações).

## O que vem pronto

- Cadastro/login com sessão em cookie httpOnly, rate limit e bloqueio de senhas vazadas
- Template enxuto: login, painel, `/design`, infraestrutura de fila/worker e embeddings, sem módulo de negócio.
  Para criar um, peça ao agente: a skill `novo-modulo` segue o padrão com um exemplo completo
  (`.claude/skills/novo-modulo/reference.md`); busca semântica usa a skill `pgvector`
- RLS no Postgres com papel restrito `app_runtime` (teste de integração prova o isolamento)
- Sistema visual com tokens (`src/styles/tokens.css`) e página viva em `/design`
- Headers de segurança, CSP, checklist de 20 itens (`docs/security-checklist.md`)
- CI: tipos, lint, formatação, testes com Postgres real, build, Playwright, `pnpm audit`, gitleaks, imagens Docker
- `AGENTS.md`, skills próprias e de terceiros em `.claude/skills`, plugins do time em `.claude/settings.json`
- Dockerfile com targets `app` e `worker` para o Coolify (`docs/deploy.md`)

## Comandos

| Comando                                | O que faz                                  |
| -------------------------------------- | ------------------------------------------ |
| `pnpm dev:all`                         | web + worker em modo dev                   |
| `pnpm check`                           | tipos, lint, formatação e testes           |
| `pnpm build`                           | build de produção                          |
| `pnpm test:e2e`                        | jornadas no Playwright (desktop e celular) |
| `pnpm db:generate` / `pnpm db:migrate` | gerar / aplicar migrações                  |
| `pnpm db:studio`                       | Drizzle Studio                             |
| `pnpm db:up` / `pnpm db:down`          | subir / parar o Postgres local             |

## Documentação

- `AGENTS.md`: regras do padrão (lidas por pessoas e agentes)
- `docs/adr/`: decisões de arquitetura
- `docs/security-checklist.md`: os 20 controles de segurança e onde estão
- `docs/deploy.md`: publicação no Coolify, backup e restauração
