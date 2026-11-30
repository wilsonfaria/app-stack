---
name: deploy-coolify
description: Publica e opera a aplicação no Coolify com Docker e Traefik (Postgres com pgvector, papel app_runtime, variáveis, migrações, worker, health check, backup e teste de restauração). Use quando o usuário pedir para publicar, configurar produção/homologação, ajustar variáveis, investigar a aplicação no ar ou configurar backup.
---

# Deploy no Coolify

Guia completo: `docs/deploy.md`. Esta skill é o roteiro de execução.

## Primeira publicação

1. **Banco**: no Coolify, crie um PostgreSQL com a imagem `pgvector/pgvector:pg17`. Anote a URL interna do admin.
2. **Papel da aplicação**: conecte como admin e rode uma vez:
   `CREATE ROLE app_runtime LOGIN PASSWORD '<senha forte>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;`
   (a migração `0003` cria o papel sem login caso ele não exista; nesse caso use `ALTER ROLE app_runtime WITH LOGIN PASSWORD '...'`).
3. **App** (recurso Dockerfile, target `app`, porta 3000, health check `/api/health`):
   variáveis `DATABASE_URL` (app_runtime), `BETTER_AUTH_URL` (URL pública https), `BETTER_AUTH_SECRET`,
   `ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_NAME`, embeddings e Turnstile. `NEXT_PUBLIC_*` são de **build**: marque "Build Variable".
4. **Worker** (mesmo repositório, Dockerfile target `worker`, sem porta pública):
   mesmas variáveis + `DATABASE_ADMIN_URL`. Ele aplica as migrações ao iniciar e depois processa a fila.
5. **Domínio**: Traefik do Coolify com HTTPS (Let's Encrypt) e redirecionamento HTTP→HTTPS ativado.
6. Gere segredos com `openssl rand -base64 32`. Nunca reutilize os do desenvolvimento.

## A cada publicação

- O CI precisa estar verde (tipos, lint, testes, build, gitleaks, audit).
- Migração nova? Ela roda no início do worker. Mudança destrutiva: faça em duas publicações (expandir → migrar dados → contrair).
- Depois do deploy: `GET /api/health` = 200, login funciona, logs sem erro.

## Backup e restauração (obrigatório)

- Coolify → banco → Backups: diário, retenção ≥ 14 dias, destino S3 externo ao servidor.
- **Teste a restauração todo mês**: restaure o último backup em um banco temporário, rode
  `select count(*) from "user";` e compare. Registre data e resultado em `docs/deploy.md`.

## Problemas comuns

- 503 no health: `DATABASE_URL` errada ou papel `app_runtime` sem login.
- Listas vazias para todos: consulta fora de `withUserScope` (RLS funcionando como esperado).
- Cookies não persistem: `BETTER_AUTH_URL` diferente do domínio público ou sem https.
