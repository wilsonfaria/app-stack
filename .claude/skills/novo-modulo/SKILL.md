---
name: novo-modulo
description: Cria um módulo de negócio completo no padrão App Stack (tabela com RLS, migração, validação Zod, queries, Server Actions, telas com os quatro estados e testes). Use quando o usuário pedir um novo cadastro, entidade, CRUD, área ou funcionalidade de negócio, como "criar módulo de indicadores", "cadastro de fornecedores" ou "tela de processos".
---

# Novo módulo

Modelo de referência: [reference.md](reference.md), com o código completo de um módulo real (`documents`) que passou
em tipos, lint, testes de integração e Playwright. Leia antes de começar e copie a estrutura; não reinvente.

## Antes de escrever código

Confirme com o usuário, em uma rodada só:

1. Nome do módulo (inglês, plural, kebab-case: `indicators`) e nome na interface (português).
2. Campos, tipos, obrigatórios e regras de validação.
3. Quem vê e quem altera (dono? organização? papel?). Isso define a política de RLS.
4. Listagem: filtros, ordenação, volume esperado.
5. Critérios de aceite (o que precisa funcionar para estar pronto).

## Passos

1. **`src/modules/<nome>/schema.ts`**: tabela com `id uuid defaultRandom`, `ownerId` (ou `organizationId`),
   `createdAt`, `updatedAt`, índices das consultas reais e `pgPolicy(...)` com `using` e `withCheck`.
2. Exporte a tabela em `src/lib/db/schema.ts` (caminho relativo).
3. `pnpm db:generate --name <nome>`. **Leia o SQL gerado.** Crie migração custom com
   `ALTER TABLE ... FORCE ROW LEVEL SECURITY;` (`pnpm exec drizzle-kit generate --custom --name force_rls_<nome>`).
   Rode `pnpm db:migrate`.
4. **`validation.ts`**: schemas Zod `.strict()`, mensagens em português, `PAGE_SIZE`.
5. **`queries.ts`** (`import "server-only"`): cada função chama `requireUser()` e usa `withUserScope()`;
   `select` explícito (DTO); listagem paginada; `count` separado.
6. **`actions.ts`** (`"use server"`): `requireUser` → `safeParse` → dono vem da sessão → `withUserScope` →
   `revalidatePath` → retorno `ActionResult` com mensagem para o usuário; erro detalhado só no `logger`.
7. **`jobs.ts`**, se houver processamento demorado: registre a fila em `src/lib/jobs/queue.ts` e o handler em `src/worker/index.ts`.
8. **`components/`**: formulário (`useActionState` + toast), tabela com `EmptyState`, confirmação para excluir.
9. **`index.ts`**: exporte só o que outras partes usam.
10. **Página** em `src/app/(app)/app/<nome>/page.tsx` com `PageHeader`; dados dentro de `<Suspense fallback={<TableSkeleton/>}>`.
    Adicione o item em `main-nav.tsx`.
11. **Testes**: validação em `tests/<nome>.test.ts`; isolamento entre usuários da tabela nova em `tests/integration/`
    (modelo na seção "Testes" do reference.md); jornada principal em `e2e/`.
12. `pnpm check && pnpm build`. Só conclua com tudo verde.

## Não faça

- Consultar tabela com RLS fora de `withUserScope` (volta vazio, de propósito).
- Aceitar `ownerId`, `status` ou `role` vindos do formulário.
- Importar arquivos internos de outro módulo.
- Criar API REST para uso só da própria interface: Server Actions resolvem.
