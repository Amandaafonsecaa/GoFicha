# GoFicha

Fila de tratativas de exceções de pedidos ordenada pelo valor estimado em risco. Cada pedido abre um dossiê
com linha do tempo, nota de custo e padrões do período, e o agente **Fichinha** sugere o próximo passo citando
as evidências do caso, sempre sujeito à revisão da equipe.

Todos os dados da demo são fictícios.

## Stack

Next.js 16 · React 19 · TypeScript · Node.js 24 · `node:test` · ESLint · Prettier · Groq para investigação real

## Estrutura

```
back/    domínio, aplicação, infraestrutura e interface (HTTP e CLI), com testes em back/testes
front/   app Next, componentes e cliente da API
         páginas e API em front/app, imagens em front/public
```

As dependências apontam para dentro: `dominio` não conhece as outras camadas, `aplicacao` define portas que a
`infraestrutura` implementa, e as rotas em `front/app` usam só `back/interface`. Os componentes do front
importam do back apenas tipos de `back/aplicacao/contratos.ts`. O ESLint e `back/testes/arquitetura.test.ts`
garantem essas regras.

## Rodar localmente

Use Node.js 24 com npm. Execute os comandos na raiz do repositório.

```sh
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000). A fila, os dossiês e o painel de padrões usam a base fictícia gerada pelo
back-end. Sem chave, a investigação retorna `degraded` e mantém os fatos do dossiê disponíveis.

## Configurar o Fichinha

Para usar o Groq localmente, crie `front/.env.local` e configure uma chave própria. O Next lê as variáveis da pasta do app.

```dotenv
GROQ_API_KEY=<sua-chave>
```

Reinicie o servidor. Na fila, busque `DEMO-170`, abra o dossiê e clique em **Investigar com o Fichinha**.
O estado `completed` indica uma análise validada pelo servidor. `GROQ_MODEL` é opcional e o padrão é
`openai/gpt-oss-20b`.

No ambiente hospedado, configure `GROQ_API_KEY` como variável de ambiente do servidor, sem o prefixo
`NEXT_PUBLIC_`. Mantenha a chave fora do Git. A produção usa apenas a base fictícia.

## Verificar

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

O build funciona sem chave do Groq e baixa as fontes do Google durante a compilação. Para rodar o build localmente,
execute `npm start` na raiz e abra [localhost:3000](http://localhost:3000).

## Créditos dos materiais

As fontes distribuídas pelo app usam a SIL Open Font License 1.1. Os arquivos abaixo incluem os avisos de copyright
originais e são servidos pelo app em `/licencas/`.

- [Inter](front/public/licencas/inter-OFL.txt)
- [Inter Tight](front/public/licencas/intertight-OFL.txt)
- [JetBrains Mono](front/public/licencas/jetbrainsmono-OFL.txt)

As imagens `buscando.png` e `concluido.png`, em `front/public/fichinha/`, são adaptações de poses da prancha do
Fichinha, cuja arte foi gerada com GPT.

As poses de carregamento e falha foram geradas com ImageGen a partir do Fichinha da landing.
