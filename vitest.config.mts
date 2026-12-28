import { createRequire } from 'node:module';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);

export default defineConfig({
  plugins: [react()],
  // Vite resolves the `@/*` tsconfig paths natively — no vite-tsconfig-paths plugin needed.
  resolve: {
    tsconfigPaths: true,
    // tsconfig maps `react` to its types, which Vite would follow at runtime too.
    alias: [{ find: /^react$/, replacement: require.resolve('react') }],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/unit/**/*.{test,spec}.ts', 'tests/unit/**/*.{test,spec}.tsx'],
  },
});
