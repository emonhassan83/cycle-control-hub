import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    // Each file boots its own in-memory replica set; the first run downloads mongod.
    testTimeout: 30_000,
    hookTimeout: 180_000,
    fileParallelism: false,
  },
});
