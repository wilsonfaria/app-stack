# Deploy (Coolify + Docker + Traefik)

Um repositório, duas imagens do mesmo `Dockerfile`:

| Recurso no Coolify | Build                           | Porta   | Função                                                  |
| ------------------ | ------------------------------- | ------- | ------------------------------------------------------- |
| **app**            | Dockerfile, target `app`        | 3000    | Next.js (standalone), health check em `/api/health`     |
| **worker**         | Dockerfile, target `worker`     | —       | aplica migrações ao iniciar e processa a fila (pg-boss) |
| **db**             | imagem `pgvector/pgvector:pg17` | interna | PostgreSQL + pgvector                                   |

## Variáveis

| Variável                                                 |   app   | worker | Observação                                           |
| -------------------------------------------------------- | :-----: | :----: | ---------------------------------------------------- |
| `DATABASE_URL`                                           |    ✓    |   ✓    | papel `app_runtime` (sem superusuário, RLS aplicado) |
| `DATABASE_ADMIN_URL`                                     |         |   ✓    | dono do schema, só para migrações                    |
| `BETTER_AUTH_URL`                                        |    ✓    |        | URL pública com https                                |
| `BETTER_AUTH_SECRET`, `ENCRYPTION_KEY`                   |    ✓    |   ✓    | `openssl rand -base64 32`; nunca reutilize os de dev |
| `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | ✓ build |        | marcar como **Build Variable**                       |
| `TURNSTILE_SECRET_KEY`                                   |    ✓    |        | proteção contra bots                                 |
| `EMBEDDING_*`                                            |    ✓    |   ✓    | provedor de embeddings                               |

## Primeira vez

1. Crie o banco (imagem acima) e conecte como admin:
   ```sql
   CREATE ROLE app_runtime LOGIN PASSWORD '<senha forte>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
   ```
2. Crie o **worker** primeiro (ele aplica as migrações), depois o **app**.
3. Domínio no app com HTTPS e redirecionamento HTTP→HTTPS.
4. Backups do banco: diário, retenção ≥ 14 dias, destino S3 fora do servidor.

## Teste de restauração (mensal)

| Data | Backup usado | Resultado | Responsável |
| ---- | ------------ | --------- | ----------- |
|      |              |           |             |
