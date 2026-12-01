import path from 'node:path'
import type { NextConfig } from 'next'

// O app Next mora em front/, mas importa back/: a raiz do repositório é a raiz do bundle e do tracing.
const raiz = path.join(import.meta.dirname, '..')

const config: NextConfig = {
  agentRules: false,
  turbopack: { root: raiz },
  outputFileTracingRoot: raiz,
  outputFileTracingExcludes: {
    '/*': ['../.goficha-local/**/*', '../docs/privado/**/*', '../.superpowers/**/*', '../.env*', './.env*'],
  },
  typescript: { tsconfigPath: '../tsconfig.json' },
}

export default config
