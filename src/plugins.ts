import { mcpPlugin } from '@payloadcms/plugin-mcp'
import type { Plugin } from 'payload'

export const plugins: Plugin[] = [
  mcpPlugin({
    collections: {
      event: { enabled: { find: true, create: true, update: true } },
      person: { enabled: { find: true, create: true, update: true } },
      time: { enabled: { find: true, create: true, update: true } },
    },
  }),
]
