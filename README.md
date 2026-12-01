# GoFicha

Fila de tratativas de exceções de pedidos ordenada pelo valor estimado em risco. Cada pedido abre um dossiê
com linha do tempo, nota de custo e padrões do período, e o agente **Fichinha** sugere o próximo passo citando
as evidências do caso, sempre sujeito à revisão da equipe.

Todos os dados da demo são fictícios.

## Stack

Next.js 16 · React 19 · TypeScript · Node.js 24 · `node:test` · ESLint · Prettier · Groq (opcional)

## Estrutura

```
back/    domínio, aplicação, infraestrutura e interface (HTTP e CLI), com testes em back/testes
front/   app Next (páginas e rotas de API em front/app), componentes e cliente da API
```

As dependências apontam para dentro: `dominio` não conhece as outras camadas, `aplicacao` define portas que a
`infraestrutura` implementa, e as rotas em `front/app` usam só `back/interface`. Os componentes do front
importam do back apenas tipos de `back/aplicacao/contratos.ts`. O ESLint e `back/testes/arquitetura.test.ts`
garantem essas regras.

## Rodar

```sh
npm install
npm run dev        # http://localhost:3000
```

Sem `GROQ_API_KEY`, a investigação do Fichinha responde em modo degradado com os fatos do dossiê. Para ativá-la,
crie `front/.env.local` (o Next lê as variáveis da pasta do app):

```sh
GROQ_API_KEY=...
# opcionais
GROQ_MODEL=openai/gpt-oss-20b
GOFICHA_CAPACIDADE_DIA=120
```

## Verificar

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build && npm start
```
