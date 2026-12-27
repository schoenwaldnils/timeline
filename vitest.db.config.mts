import { defineConfig } from 'vitest/config';

// Tests that write to a real database. Kept apart from `vitest.config.mts`, because they need a
// disposable one: TEST_POSTGRES_URL=postgres://…@localhost:5434/<not "timeline"> pnpm test:db
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'node',
    setupFiles: ['./tests/integration/setup.ts'],
    include: ['tests/integration/**/*.test.ts'],
    // All files share one database.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
