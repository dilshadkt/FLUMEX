import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Each file starts its own in-memory replica set (the first run may download mongod).
    hookTimeout: 120_000,
    testTimeout: 30_000,
    // Mongoose is a process-wide singleton: files must not share a worker.
    pool: 'forks',
    isolate: true,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts', 'src/types/**'],
      reporter: ['text-summary', 'html'],
    },
  },
});
