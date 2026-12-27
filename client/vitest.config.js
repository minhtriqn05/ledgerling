import { availableParallelism, freemem } from 'node:os';
import { defineConfig } from 'vitest/config';
import { localeParts } from './scripts/localeParts.js';
import { reactPlugins } from './scripts/reactPlugins.js';

// Test files at the same time. Every worker keeps a whole browser page (jsdom) in memory: with more of them than the
// memory can hold, each test waits for the disk until it runs out of time. What counts is the memory that is free now, half
// a GB for each: a laptop with 8 GB and an open browser has room for three, not for eleven.
const WORKERS = Math.max(1, Math.min(availableParallelism() - 1, Math.floor(freemem() / 2 ** 29)));

// Unit tests only. The PWA plugin from vite.config.js is not needed here.
export default defineConfig({
  plugins: [localeParts(), ...reactPlugins()],
  // The set-up file below is outside this folder
  server: { fs: { allow: ['..'] } },
  test: {
    environment: 'jsdom',
    // Every worker keeps jsdom loaded and gives each file a context of its own, which takes half the time of a new jsdom
    // for every file. Only counting the covered lines is slower that way.
    pool: process.argv.includes('--coverage') ? 'threads' : 'vmThreads',
    maxWorkers: WORKERS,
    // Only files next to the code in src/. Playwright tests live in e2e/ and are run by `npm run test:e2e`.
    include: ['src/**/*.test.{js,jsx}'],
    // today.mjs moves the date when TEST_NOW is set (npm run test:dates)
    setupFiles: ['../scripts/lib/today.mjs', 'src/test/setup.js'],
    css: { modules: { classNameStrategy: 'non-scoped' } },
    // npm run test:coverage: which lines of src/ the tests run (report in coverage/, not committed)
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts'],
      reporter: ['text-summary', 'json-summary', 'html'],
      // npm run test:coverage fails below these (the CI runs it): the helpers and the hooks hold the logic
      thresholds: {
        lines: 60,
        'src/utils/**': { lines: 80 },
        'src/hooks/**': { lines: 80 },
      },
    },
  },
});
