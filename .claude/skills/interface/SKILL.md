---
name: interface
description: Cria ou revisa telas seguindo o sistema visual do App Stack (tokens, shadcn/ui, estados de tela, responsividade, acessibilidade e textos em português). Use ao criar páginas, formulários, tabelas, dashboards ou diálogos, ou quando o usuário pedir para deixar uma tela mais bonita, limpa ou consistente.
---

# Interface

Referência viva: rode o app e abra `/design`. Tokens em `src/styles/tokens.css`; cores semânticas em `src/app/globals.css`.

## Regras

**Identidade**

- Só cores semânticas: `bg-primary`, `text-muted-foreground`, `bg-success/15`... Nunca `bg-blue-500` ou hex.
- Para mudar a marca de um projeto, altere `--brand-hue` (e `--brand-chroma`) e nada mais.
- Raio, sombra e espaçamento vêm dos componentes. Não invente valores.

**Hierarquia**

- Uma ação principal por tela (`Button` padrão); as outras `outline`, `ghost` ou `secondary`.
- `PageHeader` no topo de toda página: título, descrição curta e ações.
- Números em `tabular-nums`; valores importantes maiores, rótulos em `text-muted-foreground text-sm`.

**Densidade**

- Telas de trabalho: `space-y-6` entre blocos, `gap-4` em grades, tabelas com linhas de 40–48px.
- Largura máxima de conteúdo `max-w-6xl`; formulários em coluna única de até `max-w-md`/`max-w-xl`.

**Estados (obrigatório)**

- Carregando: `<Suspense fallback={<TableSkeleton/>}>` ou `Skeleton` no formato final.
- Vazio: `EmptyState` com o próximo passo ("Cadastre o primeiro indicador").
- Erro: `ErrorState` com mensagem útil; detalhes técnicos só no log.
- Sucesso: `toast.success` com o resultado ("Documento excluído.").

**Formulários**

- `Label` em todo campo; erro logo abaixo em `text-destructive text-xs`; `aria-invalid` no campo.
- Mesmo schema Zod no cliente e no servidor. Botão de envio desabilitado com spinner enquanto envia.

**Responsividade e acessibilidade**

- Comece pelo celular (`sm:`, `md:`, `lg:`). Esconda colunas secundárias de tabela no celular.
- Foco visível (já vem nos componentes), navegação por teclado, `aria-label` em botões só com ícone,
  `sr-only` para rótulos implícitos, contraste AA nos dois temas.

**Movimento**: só transições curtas que explicam uma mudança. Nada de animação decorativa.

**Texto**: português simples, frases curtas, verbos claros ("Salvar alterações", não "OK").

## Ao terminar

1. Confira a tela em 375px e 1280px, nos temas claro e escuro.
2. Rode a skill `web-design-guidelines` nos arquivos alterados.
3. Componente novo e reutilizável → adicione um exemplo em `src/app/design/page.tsx`.
