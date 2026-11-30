# 0006 — RLS com papel de execução restrito

- Status: aceita
- Data: 2026-11-30

## Contexto

Filtrar por dono só na aplicação depende de ninguém esquecer o `where`. O teste de integração mostrou que,
conectando como superusuário (padrão da imagem Docker), o Postgres ignora o RLS mesmo com `FORCE`.

## Decisão

- Dois papéis: o **admin** (dono do schema, só migrações, `DATABASE_ADMIN_URL`) e o **`app_runtime`**
  (sem superusuário, sem `BYPASSRLS`, `DATABASE_URL`), que a aplicação e o worker usam.
- Tabelas com dados de usuário: `pgPolicy` (`owner_id = current_setting('app.user_id')`) + `FORCE ROW LEVEL SECURITY`.
- Toda consulta nessas tabelas passa por `withUserScope(userId, fn)`, que abre uma transação e define `app.user_id`.

## Consequências

- Consulta fora do escopo retorna vazio em vez de vazar dados.
- Tabelas novas recebem permissões do `app_runtime` automaticamente (`ALTER DEFAULT PRIVILEGES`).
- Multi-tenant por organização: trocar a política para `organization_id` e definir `app.org_id` no mesmo helper.
