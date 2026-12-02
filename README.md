# GoFicha

**Qual pedido com exceção o time de Operações deve tratar primeiro, e por quê?**

A GoFicha é uma central de triagem e investigação de pedidos, desenvolvida com Codex para o cenário de Operações do Desafio AI-First do Gogroup. Com uma capacidade diária limitada, ela ajuda a equipe a decidir por onde começar, conferir os fatos do pedido e perceber quando a mesma exceção se concentra em um ponto do processo.

**[Abrir a demo da GoFicha](https://go-ficha.vercel.app)** · Acesso sem login, com pedidos fictícios.

## Conheça o Fichinha

<img src="front/public/fichinha/buscando.png" width="240" alt="Fichinha, o mascote da GoFicha, examinando um pedido com uma lupa">

O **Fichinha** é o mascote e o agente de investigação da GoFicha. A lupa do mascote representa o que o agente faz dentro do dossiê. Ele examina os fatos disponíveis, seleciona os que ajudam a entender a exceção, aponta o que falta confirmar e sugere uma ação do catálogo. Quando a ação envolve comunicação, ele indica os fatos que podem compor um rascunho editável. A equipe revisa a sugestão antes de agir.

## Como o projeto funciona

| Tela            | O que você pode fazer                                                                                                                        |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Visão geral** | Acompanhar as exceções abertas por dia, comparar o valor em risco coberto por prioridade e por chegada e abrir os primeiros pedidos da fila. |
| **Fila**        | Ordenar os pedidos por risco ou por chegada, localizar um caso com filtros e ver quais pedidos cabem na capacidade diária.                   |
| **Dossiê**      | Conferir a linha do tempo, a origem das evidências, os componentes do risco e o resultado da investigação do Fichinha.                       |
| **Padrões**     | Examinar concentrações por dimensões como máquina, lote ou CD e turno. **Ver na fila** abre os pedidos do recorte.                           |

### Por que essas escolhas?

- **Comparação com a chegada.** As duas ordens usam os mesmos pedidos e o mesmo corte diário. Na demo, com capacidade para 120 pedidos, a prioridade cobre **R$ 6.635,25** em risco estimado, frente a **R$ 4.303,00** na ordem de chegada. A diferença de **R$ 2.332,25** mede a exposição estimada coberta pela seleção.
- **Dossiê em camadas.** A ficha reúne a identificação e a posição na fila. Cada aba abre uma folha com uma tarefa específica. A metáfora do papel dá lugar ao detalhe sem misturar linha do tempo, investigação, padrões e nota de custo.
- **Cálculo no back-end, investigação com IA.** O servidor calcula prazos, risco, custos e concentrações. O Groq recebe os fatos já apurados e devolve referências a essas evidências. O servidor valida as referências e monta a resposta exibida na aplicação.
- **Padrões como pistas.** Uma concentração ajuda a escolher onde investigar. O recorte na fila aproxima o padrão agregado dos pedidos que precisam ser conferidos.
- **Demo pública com base própria.** Os dados fornecidos no desafio foram explorados em ambiente privado. A aplicação publicada usa uma base fictícia gerada pelo projeto, processada pelas mesmas regras de fila, risco, padrões e dossiê.

### Um caso para explorar

1. Abra a [fila filtrada para o pedido DEMO-170](https://go-ficha.vercel.app/fila?busca=DEMO-170).
2. Abra o dossiê. O pedido saiu da posição **170** na chegada para a **1ª** por prioridade, com **R$ 130,50** em risco estimado. A aba **Nota de custo** mostra as parcelas dessa conta.
3. Vá à aba **Investigação** e clique em **Investigar com o Fichinha**. Confira a fonte das evidências e o próximo passo sugerido.
4. Em **Padrões**, escolha **Falha de personalização** e analise por **Máquina**. A demo destaca a **MAQ-A**, com 24 casos. Use **Ver na fila** para conferir o grupo.

## Rodar localmente

Use **Node.js 24** com npm e rode os comandos abaixo na raiz do repositório.

```sh
npm ci
npm run dev
```

Abra [localhost:3000](http://localhost:3000). A fila, os dossiês e o painel de padrões funcionam com a base fictícia sem configuração adicional.

### Ativar a investigação com Groq

Crie `front/.env.local`, adicione sua chave e reinicie o servidor.

```dotenv
GROQ_API_KEY=<sua-chave>
```

`GROQ_MODEL` é opcional. O padrão do projeto é `openai/gpt-oss-20b`. Uma análise validada retorna `completed`. Sem chave ou em caso de falha do provedor, o fluxo retorna `degraded` e mantém os fatos calculados do dossiê disponíveis.

No ambiente hospedado, configure `GROQ_API_KEY` como variável de ambiente do servidor, sem o prefixo `NEXT_PUBLIC_`. Mantenha a chave fora do Git.

## Stack e estrutura

**Next.js 16 · React 19 · TypeScript · Node.js 24 · Groq**

```text
back/   Regras de domínio, casos de uso, integração com Groq, API, CLI e testes.
front/  Aplicação Next.js, componentes, cliente da API e assets públicos.
```

O domínio concentra as regras de Operações. A aplicação coordena os casos de uso, e a infraestrutura implementa as integrações. A interface consome os contratos da API.

### Verificações

```sh
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

O build funciona sem chave do Groq e baixa as fontes do Google durante a compilação. Após compilar, execute `npm start` na raiz e abra [localhost:3000](http://localhost:3000).

## Créditos

O Fichinha foi criado com GPT. As poses de carregamento e falha foram geradas com ImageGen a partir da arte do mascote na landing.

As fontes usam a SIL Open Font License 1.1. [Inter](front/public/licencas/inter-OFL.txt) · [Inter Tight](front/public/licencas/intertight-OFL.txt) · [JetBrains Mono](front/public/licencas/jetbrainsmono-OFL.txt)
