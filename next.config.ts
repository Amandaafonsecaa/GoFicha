import type { NextConfig } from 'next'

const config: NextConfig = {
  agentRules: false,
  outputFileTracingExcludes: {
    '/*': ['./.goficha-local/**/*', './docs/privado/**/*'],
  },
}

export default config
