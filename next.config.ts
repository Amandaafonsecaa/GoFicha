import type { NextConfig } from 'next'

const config: NextConfig = {
  agentRules: false,
  outputFileTracingExcludes: {
    '/*': ['./.goficha-local/**/*', './goficha-docs/**/*'],
  },
}

export default config
