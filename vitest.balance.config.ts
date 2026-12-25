import { defineConfig } from 'vitest/config';

/** Slow AI-vs-AI report used while tuning. Not part of CI. */
export default defineConfig({
  test: { include: ['tests/balance/**/*.test.ts'], testTimeout: 600_000, disableConsoleIntercept: true },
});
