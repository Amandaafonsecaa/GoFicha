import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'

// No padrão (sintaxe de .gitignore), "#" inicial é comentário: o alias precisa de "\\#".
const alias = caminho => `\\#back/${caminho}`

const grupo = (group, alvo) => ({
  group,
  message: `${alvo} (Clean Architecture, ver docs/arquitetura.md)`,
})

const restringir = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
})

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Variáveis com prefixo "_" são descartes intencionais (ex.: tirar um campo com rest).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
    },
  },
  // Regra de dependência (Clean Architecture, ver docs/arquitetura.md). Os globs são disjuntos:
  // num bloco posterior, `no-restricted-imports` substituiria as opções do anterior.
  restringir(
    ['back/dominio/**'],
    [
      grupo(
        [
          alias('aplicacao/**'),
          alias('infraestrutura/**'),
          alias('interface/**'),
          '**/aplicacao/**',
          '**/infraestrutura/**',
          '**/interface/**',
        ],
        'domínio não pode depender de outras camadas',
      ),
      grupo(['node:*'], 'domínio não pode depender de Node'),
      grupo(['next', 'next/*', 'react'], 'domínio não pode depender de next nem de react'),
    ],
  ),
  restringir(
    ['back/aplicacao/**'],
    [
      grupo(
        [alias('infraestrutura/**'), alias('interface/**'), '**/infraestrutura/**', '**/interface/**'],
        'aplicação não pode depender de infraestrutura nem de interface',
      ),
      grupo(['node:*'], 'aplicação não pode depender de Node'),
      grupo(['next', 'next/*', 'react'], 'aplicação não pode depender de next nem de react'),
    ],
  ),
  restringir(
    ['back/infraestrutura/**'],
    [grupo([alias('interface/**'), '**/interface/**'], 'infraestrutura não pode depender da interface')],
  ),
  restringir(
    ['app/**'],
    [
      grupo(
        [
          alias('dominio/**'),
          alias('aplicacao/**'),
          alias('infraestrutura/**'),
          '**/back/dominio/**',
          '**/back/aplicacao/**',
          '**/back/infraestrutura/**',
        ],
        'app só pode depender de back/interface',
      ),
    ],
  ),
  // Até a Task 8 mover o front para front/, components/ e lib/front/ também seguem a regra.
  // O ESLint bloqueia qualquer import de back/ exceto contratos.ts; que seja só `import type` é
  // verificado por back/testes/arquitetura.test.ts.
  // Exceção: contratos.ts (a negação só vale porque a pasta aplicacao não é excluída por inteiro).
  restringir(
    ['front/**', 'components/**', 'lib/front/**'],
    [
      grupo(
        [
          alias('dominio/**'),
          alias('infraestrutura/**'),
          alias('interface/**'),
          alias('aplicacao/*'),
          `!${alias('aplicacao/contratos.ts')}`,
          alias('aplicacao/*/**'),
          '**/back/dominio/**',
          '**/back/infraestrutura/**',
          '**/back/interface/**',
          '**/back/aplicacao/*',
          '!**/back/aplicacao/contratos.ts',
          '**/back/aplicacao/*/**',
        ],
        'front só pode importar tipos de back/aplicacao/contratos.ts',
      ),
    ],
  ),
  globalIgnores([
    '.next/**',
    'node_modules/**',
    'next-env.d.ts',
    'docs/**',
    'goficha-docs/**',
    '.goficha-local/**',
    '.superpowers/**',
  ]),
])
