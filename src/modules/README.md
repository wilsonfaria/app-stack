# Módulos de negócio

Cada assunto do sistema ganha uma pasta aqui (`indicators`, `processes`, `suppliers`...):

```
<nome>/
  schema.ts       tabelas Drizzle + pgPolicy (RLS)
  validation.ts   schemas Zod
  queries.ts      leituras (requireUser + withUserScope)
  actions.ts      Server Actions
  jobs.ts         tarefas do worker (opcional)
  components/     UI do módulo
  index.ts        API pública
```

Para criar um, peça ao agente ("crie o módulo de indicadores"): a skill `novo-modulo` segue o padrão
e o exemplo completo em `.claude/skills/novo-modulo/reference.md`.
