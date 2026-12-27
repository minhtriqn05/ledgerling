import { availableParallelism, freemem } from "node:os";
import { defineConfig } from "vitest/config";

// Test files at the same time: one processor stays free for MongoDB, and every file needs up to half a GB of the memory that is
// free now. More of them only wait for each other, until the tests that hash many passwords run out of time.
const WORKERS = Math.max(1, Math.min(availableParallelism() - 1, Math.floor(freemem() / 2 ** 29)));

export default defineConfig({
  test: {
    environment: "node",
    // The tests of one module lie beside its code; tests/ has the ones about the whole API
    include: ["src/**/*.test.js", "tests/**/*.test.js"],
    // One in-memory MongoDB for the whole run, and a database of its own on it for every test file
    globalSetup: ["tests/globalSetup.js"],
    // today.mjs moves the date when TEST_NOW is set (npm run test:dates)
    setupFiles: ["../scripts/lib/today.mjs", "tests/setup.js"],
    pool: "threads",
    maxWorkers: WORKERS,
    // The first run downloads the MongoDB binary, which can take a while
    hookTimeout: 120000,
    testTimeout: 20000,
    // npm run test:coverage: which lines of src/ the tests run (report in coverage/, not committed)
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      reporter: ["text-summary", "json-summary", "html"],
      // npm run test:coverage fails below these (the CI runs it)
      thresholds: { lines: 80, branches: 80 },
    },
    // Tests never read .env, so they can never reach the Atlas database
    env: {
      // src/app.ts turns the rate limits off when NODE_ENV is "test"
      NODE_ENV: "test",
      JWT_SECRET: "test-secret",
      JWT_EXPIRES_IN: "1h",
      // A test that is about the log listens to it (vi.spyOn(log, "error"))
      LOG_LEVEL: "silent",
    },
  },
});
