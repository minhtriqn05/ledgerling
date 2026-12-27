import { availableParallelism, freemem } from 'node:os';
import { defineConfig, devices } from '@playwright/test';
import { API_URL, APP_PORT, APP_URL } from './e2e/helpers/servers.js';

// End-to-end tests (npm run test:e2e). Playwright starts both servers itself:
// - the API on port 4100 with an in-memory database (npm run start:e2e in /server), never Atlas
// - the production build of the app (vite build, then vite preview on port 5174), so the tests run the code that is
//   deployed. A dev server would compile hundreds of modules on every first load and make long tests time out.
// E2E_API_PORT and E2E_APP_PORT choose other ports (e2e/helpers/servers.js).

// The guided tour opens for somebody who never saw it, over the whole page. Every test browser starts as if it saw the
// tour already, so a test can click on the page right after signing in. e2e/ux-polish.spec.js empties this for the tour itself.
const TOUR_SEEN = [{ name: 'ledgerling.tourSeen', value: '1' }];

// The build, the traces and the report of a run belong to its port: a second run on other ports leaves them alone
const DIST = `--outDir dist-e2e/${APP_PORT}`;

// Browsers at the same time: one for every two processors, like Playwright's own rule, but also at most one for every
// 0.75 GB of memory that is free now. A laptop with 12 processors and 8 GB would open 6, run out of memory, and tests that
// need 10 seconds would run out of their 30.
const WORKERS = Math.max(1, Math.min(Math.floor(availableParallelism() / 2), Math.floor(freemem() / (0.75 * 2 ** 30))));

export default defineConfig({
  testDir: './e2e',
  outputDir: `./test-results/${APP_PORT}`,
  timeout: 30000,
  expect: { timeout: 10000 },
  // On the CI a forgotten test.only fails the run instead of quietly skipping every other test
  forbidOnly: Boolean(process.env.CI),
  workers: WORKERS,
  reporter: [['list'], ['html', { open: 'never', outputFolder: `playwright-report/${APP_PORT}` }]],
  use: {
    baseURL: APP_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // The build registers a service worker that keeps the files of the app. Only e2e/offline.spec.js is about it; everywhere
    // else it is blocked, so every test loads the build from the server.
    serviceWorkers: 'block',
    storageState: {
      cookies: [],
      origins: [{ origin: APP_URL, localStorage: TOUR_SEEN }],
    },
  },
  // Every test runs on Chrome, on a desktop and on a phone screen. The main flow of each feature is tagged @smoke
  // (test('...', { tag: '@smoke' }, ...)); those also run on Firefox and on Safari of an iPhone.
  // npm run test:e2e:chromium runs the first two projects, npm run test:e2e:smoke the last two, npm run test:e2e both
  // parts one after the other (like the two CI jobs).
  // Firefox and WebKit need much more processor than Chrome: one test at a time each, or the long tests take three
  // times as long on a laptop and run out of time.
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@smoke/, workers: 1 },
    // Playwright's WebKit draws without the GPU: the endless decorations of the public pages (three drifting lights, the coin
    // of the logo) cost up to 0.6 s per frame there, so every click waits for the page to hold still. With reduced
    // motion, which the app follows, a frame takes 16 ms. A real iPhone moves those layers on its GPU.
    // The iPhone's 3 device pixels per CSS pixel make every frame 9 times bigger to draw: on the 4 processors of the CI
    // one click waited up to 7 s for the page to hold still, and the admin test ran out of its 30 s (F-041). The iPhone
    // screen, touch and browser stay; only the drawing is at 1 device pixel (measured on Linux with 1.5 processors:
    // 10.4 s of waiting in that test at 3 pixels, 3.0 s at 1).
    { name: 'webkit', use: { ...devices['iPhone 14'], deviceScaleFactor: 1, reducedMotion: 'reduce' }, grep: /@smoke/, workers: 1 },
  ],
  webServer: [
    {
      command: 'npm run start:e2e',
      cwd: '../server',
      url: `${API_URL}/health`,
      // The first run downloads the MongoDB binary
      timeout: 180000,
      reuseExistingServer: false,
    },
    {
      // Built into its own folder, so it never replaces the dist/ of `npm run build`
      command: `npm run build -- ${DIST} && npm run preview -- ${DIST} --port ${APP_PORT} --strictPort`,
      url: APP_URL,
      timeout: 120000,
      reuseExistingServer: false,
      // Passed through the env option (not "VAR=value npm run build") so it also works on Windows.
      // A variable that is already set wins over client/.env in Vite.
      // The page with every shared component (e2e/showcase.spec.js) is only in this build
      env: { VITE_API_URL: API_URL, VITE_SHOWCASE: 'true' },
    },
  ],
});
