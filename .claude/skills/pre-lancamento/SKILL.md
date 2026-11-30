---
name: pre-lancamento
description: Revisão de segurança antes de publicar a aplicação, cobrindo os 20 itens do checklist do App Stack (segredos, RLS, criptografia, autenticação, cookies, rate limit, bots, SQL parametrizado, validação, redirect, upload, respostas, headers, HTTPS, dependências). Use antes de um lançamento, deploy importante, ou quando o usuário pedir auditoria ou revisão de segurança.
---

# Pré-lançamento

Checklist e onde cada controle está: `docs/security-checklist.md`. Para cada item, **verifique no código** (não presuma)
e marque ✅ ok, ⚠️ parcial ou ❌ falha, com `arquivo:linha` como evidência.

## Verificações automáticas (rode primeiro)

```bash
pnpm check && pnpm build
pnpm audit --prod --audit-level high
docker run --rm -v "$PWD:/repo" zricethezav/gitleaks:latest detect --source /repo --redact
```

## Verificações manuais

1. **Chaves**: busque `NEXT_PUBLIC_` e confirme que nenhum é segredo; busque `process.env` fora dos arquivos permitidos.
2. **Histórico do Git**: gitleaks acima. Segredo encontrado → **revogue a chave** (reescrever o histórico não basta).
3. **Banco público**: o navegador nunca acessa o Postgres; porta do banco só em 127.0.0.1/rede interna.
4. **RLS**: toda tabela com dado de usuário tem `pgPolicy` + `FORCE` e teste de isolamento em `tests/integration/`.
5. **Criptografia**: campos sensíveis (documentos pessoais, tokens de terceiros) usam `encrypt()`.
6. **Autenticação no servidor**: toda action/route/query privada chama `requireUser()`. Liste as que não chamam.
7. **Logs**: nenhum `logger`/`console` com senha, token, cookie ou conteúdo; logs não ficam expostos publicamente.
8. **Adulteração de campos**: schemas `.strict()`; `ownerId`/`role`/`status` nunca vêm do cliente.
9. **Cookies**: httpOnly, `secure` em produção, `sameSite=lax`.
10. **Senhas**: só o Better Auth guarda (scrypt). Nenhuma tabela própria com senha.
11. **Tentativas de login**: `rateLimit.customRules` em `src/lib/auth/server.ts`; teste 6 logins errados → 429.
12. **Bots**: Turnstile configurado em produção (`TURNSTILE_SECRET_KEY` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY`).
13. **SQL**: nenhum `sql.raw`, nenhuma concatenação de string em SQL.
14. **Entradas**: toda entrada externa passa por Zod no servidor (actions, routes, searchParams, jobs).
15. **URL**: redirects usam `safeRedirectPath`; nada de `dangerouslySetInnerHTML` com conteúdo do usuário.
16. **Upload**: `validateUpload` com limite de tamanho e tipos permitidos; nome de arquivo nunca reaproveitado.
17. **Respostas enxutas**: queries com `select` explícito; nada de devolver a linha inteira ou erros internos.
18. **Headers**: `curl -I https://<dominio>` mostra CSP, HSTS, nosniff, X-Frame-Options, Referrer-Policy.
19. **HTTPS**: HTTP redireciona para HTTPS no Traefik; `BETTER_AUTH_URL` com https.
20. **Dependências**: `pnpm audit` sem high/critical; Renovate ativo; plugin `supply-chain-risk-auditor` em dependências novas.

Use também os plugins Trail of Bits `insecure-defaults` e `differential-review` no diff da versão.

## Resultado

Entregue uma tabela com os 20 itens, status, evidência e a correção sugerida para cada ⚠️/❌.
Não publique com ❌ nos itens 1, 2, 4, 6, 8, 13 ou 14.
