# 0005 — Content Security Policy sem nonce

- Status: aceita
- Data: 2026-11-30

## Contexto

Uma CSP com nonce exige gerar o nonce por requisição no `proxy.ts`, o que torna todas as páginas dinâmicas e
desliga os shells estáticos do Cache Components (pior desempenho e custo maior).

## Decisão

CSP estática em `next.config.ts` com `script-src 'self' 'unsafe-inline'`, mantendo bloqueados `object-src`,
`frame-ancestors`, `base-uri`, `form-action` e origens externas. Demais headers (HSTS, nosniff, X-Frame-Options,
Referrer-Policy, Permissions-Policy, COOP) aplicados a todas as rotas.

## Consequências

- Proteção contra XSS depende principalmente do escape do React e da proibição de `dangerouslySetInnerHTML`
  com conteúdo do usuário.
- Projetos com exigência maior (dados muito sensíveis) podem migrar para nonce aceitando renderização dinâmica.
