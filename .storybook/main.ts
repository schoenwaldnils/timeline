import { createRequire } from 'node:module'

import type { StorybookConfig } from '@storybook/nextjs-vite'
import jsx from '@svgr/plugin-jsx'
import svgo from '@svgr/plugin-svgo'
import { mergeConfig } from 'vite'
import svgr from 'vite-plugin-svgr'

import { svgrOptions } from '../svgr.config.js'

// Stories never ask Algolia, but its client throws without keys. `next.config.js` reads these.
process.env.ALGOLIA_APPLICATION_ID = 'storybook'
process.env.ALGOLIA_API_KEY = 'storybook'

const mock = (name: string) => `${import.meta.dirname}/mocks/${name}.ts`

/**
 * The visual tests addon has its own package in `visual-tests/`, because CI and
 * Vercel cannot reach its private registry. Storybook has to work without it.
 */
const getVisualTestsAddon = (): string[] => {
  const require = createRequire(new URL('./visual-tests/package.json', import.meta.url))

  try {
    return [require.resolve('@fpm/storybook-addon-local-visual-tests/preset')]
  } catch {
    console.warn('No "Visual tests" panel: run `pnpm visual-tests:install`. See readme.md.')
    return []
  }
}

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  addons: [
    ...getVisualTestsAddon(),
    '@storybook/addon-vitest',
    '@storybook/addon-a11y',
    '@storybook/addon-docs',
  ],
  framework: {
    name: '@storybook/nextjs-vite',
    // SVGs are React components here (see `svgr` below), not `next/image` sources.
    options: { image: { excludeFiles: ['**/*.svg'] } },
  },
  viteFinal: (viteConfig) =>
    mergeConfig(viteConfig, {
      plugins: [
        svgr({ include: '**/*.svg', svgrOptions: { ...svgrOptions, plugins: [svgo, jsx] } }),
      ],
      resolve: {
        alias: [
          // Stories run without a server.
          { find: '@/lib/fetchSidebarContent', replacement: mock('fetchSidebarContent') },
          { find: '@/hooks/useGetUser', replacement: mock('useGetUser') },
        ],
      },
    }),
}

export default config
