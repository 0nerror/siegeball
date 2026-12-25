import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

/** Rejected prototype art stays in the repo for reference but must never ship to players. */
const LEGACY = ['assets/characters', 'assets/ui', 'assets/previews', 'assets/manifest.json'];

export default defineConfig({
  // Relative base: the build works from any sub-path, including a GitHub Pages project page.
  base: './',
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [
    {
      name: 'siegeball-drop-legacy-art',
      apply: 'build',
      closeBundle() {
        for (const p of LEGACY) rmSync(resolve(import.meta.dirname, 'dist', p), { recursive: true, force: true });
      },
    },
  ],
  test: { include: ['tests/**/*.test.ts'], exclude: ['tests/balance/**'] },
});
