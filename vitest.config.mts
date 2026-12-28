import { createRequire } from 'node:module';

import { storybookTest } from '@storybook/addon-vitest/vitest-plugin';
import react from '@vitejs/plugin-react';
import { playwright } from '@vitest/browser-playwright';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [react()],
        // Vite resolves the `@/*` tsconfig paths natively, no vite-tsconfig-paths plugin needed.
        resolve: {
          tsconfigPaths: true,
          // tsconfig maps `react` to its types, which Vite would follow at runtime too.
          alias: [{ find: /^react$/, replacement: require.resolve('react') }],
        },
        test: {
          name: 'unit',
          environment: 'jsdom',
          globals: true,
          setupFiles: ['./vitest.setup.ts'],
          include: ['tests/unit/**/*.{test,spec}.ts', 'tests/unit/**/*.{test,spec}.tsx'],
        },
      },
      {
        // Runs every story in Chromium. Plugins and aliases come from `.storybook/main.ts`.
        plugins: [storybookTest({ configDir: `${import.meta.dirname}/.storybook` })],
        test: {
          name: 'storybook',
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
  },
});
