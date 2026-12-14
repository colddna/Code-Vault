import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    // Every variable from .env (not only VITE_ ones), so tests can reach the test database.
    env: { ...loadEnv('test', process.cwd(), ''), NODE_ENV: 'test' },
    // Test files share one test database, so they run one at a time.
    fileParallelism: false,
    // Atlas is a network database: give each test a little longer than the 5-second default.
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
