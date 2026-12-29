import { mcpPlugin } from '@payloadcms/plugin-mcp'
import type { Plugin } from 'payload'

export const plugins: Plugin[] = [
  mcpPlugin({
    collections: {
      event: { enabled: { find: true, create: true, update: true } },
    },
  }),
]
