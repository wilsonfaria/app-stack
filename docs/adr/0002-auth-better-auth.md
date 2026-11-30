# 0002 — Autenticação com Better Auth

- Status: aceita
- Data: 2026-11-30

## Contexto

Toda aplicação tem login. O Auth.js passou a ser mantido em modo de manutenção; serviços externos (Clerk, Auth0)
tiram os dados de usuário do nosso Postgres e cobram por usuário.

## Decisão

Better Auth com adaptador Drizzle: usuários, sessões, contas e rate limit no próprio Postgres.
E-mail e senha habilitados, bloqueio de senhas vazadas, Turnstile opcional.
Plugins (organização/multi-tenant, 2FA, SSO, magic link) são adicionados por projeto.

## Consequências

- Sessão em cookie httpOnly; autorização feita no servidor por `requireUser()`.
- Ao adicionar plugins que criam tabelas, gerar o schema com `npx @better-auth/cli generate` e criar migração.
