# Testing

The same checks run on every pull request into `main` and again after the merge (GitHub Actions,
[ci.yml](../.github/workflows/ci.yml)); one more checks the live site after every deploy
([live-smoke.yml](../.github/workflows/live-smoke.yml)). The API tests and the end-to-end tests use
[mongodb-memory-server](https://github.com/typegoose/mongodb-memory-server), never the production database. Only the live
smoke test writes there, with one temporary account that it deletes at the end.

## The whole CI on your computer

`npm run ci:local` in the root folder runs every step of `ci.yml` in the same order, in a clean copy of the project that
holds only the files GitHub would see, so green here means green there. A test compares its list of steps with the
workflow file: a step added to only one of them makes it fail.

`npm run ci:local -- --quick` stays in the working folder, leaves out the browsers and the special days and needs a few
minutes. `--only=e2e` runs one job, and `--from=<folder>` tests a copy that was put aside before the work went on. The logs
go to `study/logs/`, which git ignores; the pictures and traces of a browser test that failed are kept next to its log.
Run nothing heavy at the same time: a browser that has to wait for the processor or the disk fails tests that are fine.

## Latest results

Measured on <!-- facts:measured.date -->26 December 2026<!-- /facts --> on Windows 11 with Node <!-- facts:measured.node -->24.22.3<!-- /facts --> by `npm run ci:local` (the CI runs the same
commands on Ubuntu 24.04). A green run writes its numbers into [measured.json](measured.json).

| Check | Command | Result |
|-------|---------|--------|
| Documents and repository | `npm run docs:check`, `npm run repo:check`, `npm run test:scripts` | no problem found |
| Clean code | `npm run lint`, `npm run quality` | no problem found |
| Server lint | `cd server && npm run lint` | 0 warnings |
| Server tests | `cd server && npm test` | <!-- facts:server.files -->62<!-- /facts --> files, **<!-- facts:server.tests -->1,044<!-- /facts --> passed** |
| Server coverage | `cd server && npm run test:coverage` | **<!-- facts:server.lines -->93.9%<!-- /facts --> lines**, <!-- facts:server.branches -->91.2%<!-- /facts --> branches (fails below 80% lines or branches) |
| Types | `npm run typecheck` in `server/` and `client/` | no error |
| Client lint | `cd client && npm run lint` | 0 warnings, and every color, font, corner and space is a token (`client/scripts/design-check.js`) |
| Client unit tests | `cd client && npm test` | <!-- facts:client.files -->217<!-- /facts --> files, **<!-- facts:client.tests -->2,304<!-- /facts --> passed** |
| Client coverage | `cd client && npm run test:coverage` | **<!-- facts:client.lines -->88%<!-- /facts --> lines**; `src/utils` <!-- facts:client.utils -->95%<!-- /facts -->, `src/hooks` <!-- facts:client.hooks -->99.4%<!-- /facts --> (fails below 60%, or 80% in utils and hooks) |
| i18n | `cd client && npm run i18n:check` | <!-- facts:languages -->8<!-- /facts --> languages, <!-- facts:keys -->1,297<!-- /facts --> keys each, and no page uses a text it does not load |
| Build | `cd client && npm run build` | OK, PWA precache of <!-- facts:build.precache -->214<!-- /facts --> entries |
| Size of the first load | `cd client && npm run size` | <!-- facts:build.firstLoad -->190 kB<!-- /facts --> of gzip JavaScript (fails above its budget) |
| Special days | `npm run test:dates` in both folders, in two time zones | every unit test green on 5 difficult days |
| End-to-end, Chrome | `cd client && npm run test:e2e:chromium` | **<!-- facts:chrome.passed -->559<!-- /facts --> passed**, <!-- facts:chrome.skipped -->33<!-- /facts --> skipped (tests written for a phone only or a wide screen only) |
| End-to-end, Firefox + WebKit | `cd client && npm run test:e2e:smoke` | **<!-- facts:smoke.passed -->75<!-- /facts --> passed**, <!-- facts:smoke.skipped -->1<!-- /facts --> skipped (<!-- facts:smoke.flows -->38<!-- /facts --> `@smoke` flows × 2 browsers) |

## Server: Vitest + Supertest

The tests of a feature stand beside its code (`server/src/modules/budgets/budgets.test.js`), those of the whole API in
`server/tests/`: <!-- facts:server.files -->62<!-- /facts --> files. One MongoDB in memory, a replica set because every write is a transaction, is started for the
whole run (`tests/globalSetup.js`); `tests/setup.js` gives every file its own empty database in it and builds the unique indexes
first, so duplicates are refused from the first test. Supertest sends real HTTP requests to the Express app, so everything a
request goes through runs, and every answer is compared with its documentation.

Every endpoint is tested for **success, 400, 401, 404 for another user's data and 409** where it applies. Besides the
files per feature there are cross-cutting suites:

| File | What it proves |
|------|----------------|
| `ownership.test.js` | One table of every route with an id (the debts have theirs in `debts.test.js`): user A using user B's ids always gets 404 and changes nothing |
| `massAssignment.test.js` | Fields a client must never set (`userId`, `role`, `type`, `savedAmount` ...) are ignored |
| `inputValidation.test.js`, `security.test.js` | MongoDB operators, oversized bodies, rate limits, headers, CORS |
| `dataExposure.test.js` | No answer carries a password hash, a token version or another internal field |
| `concurrency.test.js` | Requests at the same moment give one budget warning and one weekly summary, one of two equal categories, budgets or accounts, and a bulk delete from two devices never fails. `wallets.test.js` and `recurring.test.js` do the same for the default wallet and the recurring rules |
| `crossCheck.test.js` | Stats, reports, budgets and wallet balances agree with each other on the same data |
| `dashboard.test.js` | `GET /dashboard` and `GET /lookups` give exactly what the single routes give, and the Dashboard costs at most 15 MongoDB commands |
| `memory.test.js` | What the server remembers for a moment is forgotten as soon as it changes |
| `scenario.test.js` | One wallet of 10,000,000 VND goes through savings, borrowing, paying back, lending, collecting and a budgeted meal: every balance, debt and total is right after each step |
| `upgrade.test.js` | An account made by an older version gets the new default categories once, in its language, and keeps every category, transaction and goal it had |
| `vietnamTime.test.js` | Month borders at 00:00 +07:00, every page just after midnight on the 1st, the 7 days of the weekly summary. Short months and leap years are in `recurrence.test.js` |
| `indexes.test.js` | The main queries use an index (`explain()`), never a collection scan |
| `change.test.js` | A write is saved as a whole or not at all, and the writes of one user wait for each other |
| `ledger.test.js` | Hundreds of random writes (fast-check): the kept sums always equal those made from nothing, and those of the old aggregations |
| `onlyTheStore.test.js` | No file but `ledger/store.ts` writes transactions or transfers |
| `idempotency.test.js`, `version.test.js`, `etag.test.js` | A repeated request saves nothing twice, an edit never overwrites a newer one, and nothing new answers 304 |
| `events.test.js`, `jobs.test.js` | What a stopped server left behind is done by the next one |
| `migrations.test.js` | A migration shows what it would do, does it once and is remembered |
| `apiDocs.test.js` | Routes, Swagger, `docs/api-plan.md`, `docs/erd.md` and the client translations list the same endpoints, codes and fields |
| `realtime.test.js` | Socket.IO events reach only the user's own devices; revoked tokens are disconnected |
| `loginTiming.test.js` | A login with an unknown email takes as long as one with a wrong password |

Run one file: `npx vitest run src/modules/budgets` (in `server/`). `npm run typecheck` looks for wrong types.

## Client: Vitest + React Testing Library

The <!-- facts:client.files -->217<!-- /facts --> test files sit next to the code they test (`DatePicker.test.jsx` beside `DatePicker.tsx`). jsdom stands in for the browser;
`src/test/setup.js` adds the `jest-dom` matchers. The code goes through the React Compiler first, like the one of the build
(`scripts/reactPlugins.js`). The helpers in `src/utils` (formatting, Vietnam dates, CSV, the
quick-add parser) and the hooks in `src/hooks` have the strictest threshold, because they hold the logic.

Run one file: `npx vitest run src/utils/quickAdd.test.js` (in `client/`). `npm run typecheck` looks for wrong types; the types of the API
(`src/api/schema.ts`) come from the server through `npm run docs:sync`.

## Special days

A date function that is right in the middle of a month can be wrong on the last evening of the year. `npm run test:dates`
(in `server/` and in `client/`) runs all unit tests again as if today were:

- the last half hour of a year in Vietnam, and the first one of the next year, which is still the old year in UTC;
- the last day of February, in a short year and in a leap year;
- a 31st before a month of 30 days.

The CI does this in UTC, where its machines and the API live, and in the time zone of Vietnam. One day by hand:
`TEST_NOW=2028-02-29T12:00:00+07:00 npm test`.

## Documents and repository

| Command (root folder) | What it finds |
|-----------------------|---------------|
| `npm run docs:check` | tables, diagrams and numbers older than the code, wrong numbers typed by hand, a `README.vi.md` that no longer matches `README.md`, old names of a feature, dead links and anchors, pictures nobody uses, Mermaid mistakes, lines GitHub would show without their formatting |
| `npm run repo:check` | imports with the wrong letter case (Windows forgives them, Linux does not), lock files without the Linux packages, mistakes in the workflow files, private data such as an e-mail address |
| `npm run lint` | mistakes in the scripts of the root folder; `server/` and `client/` have a lint of their own |
| `npm run quality` | see [Clean code](#clean-code) |
| `npm run test:scripts` | the checks themselves: each one gets a document or a file with a mistake and has to find it |
| `npm run docs:links` | addresses that do not open any more. It needs the internet, so it is run by hand and never by the CI |

`npm run docs:sync` writes what the code says between the marks `<!-- facts:name -->` and `<!-- /facts -->` of a document:
the number of endpoints, the list of pages, the ER diagram, the npm scripts. The words around them, and the last column of
a table, are written by a person; a new row starts with `…`, and the check stays red until somebody has explained it.

## Clean code

The rules for the code are checked by machines, in every pull request:

| Rule | Limit | Checked by |
|------|-------|------------|
| Copied code | at most 1.5% of the lines | `npm run quality` ([jscpd](https://github.com/kucherenko/jscpd), `.jscpd.json`) |
| Files that import each other in a circle | none | `npm run quality` |
| Files, exports and packages nothing uses | none | `npm run quality` ([Knip](https://knip.dev), `knip.json`) |
| Translations and CSS classes nothing uses | none | `npm run quality` |
| Length of a file | 300 lines; translations, sample data and tests may be longer | `npm run quality` |
| Length of a function or component | 60 lines without blank lines and comments; tests may be longer | `npm run lint` |
| `console.log` in the app | none | `npm run lint` in `server/` and `client/` |
| The rules of React hooks | no exception without a reason next to it | `npm run lint` in `client/` |

The files that describe the API for Swagger are longer than 300 lines. `scripts/lib/length.mjs` lists each of them with the
length it has today, so it cannot grow.

## End-to-end: Playwright

`npm run test:e2e` builds the app, serves it with `vite preview` on port 5174, starts the API on port 4100 with an
in-memory database (`npm run start:e2e` in `server/`) and runs `client/e2e/*.spec.js`:

- **Every test** on Chrome with a desktop viewport and with a Pixel 7 phone viewport.
- **The main flow of each feature**, tagged `@smoke`, also on desktop Firefox and on an iPhone 14 (WebKit).
- `a11y.spec.js` runs axe-core (WCAG 2.1 A and AA rules) on every page, on the signed-in ones in both themes, and on the
  user menu, the command palette, the form of a transaction, its drawer and the guided tour: no serious or critical issue
  is allowed.
- `debts.spec.js` plays the scenario of `scenario.test.js` through the screens and reads every number of the Dashboard after
  each step; `daily-chart.spec.js` checks the chart by day, its two colors and the list of the day that was clicked.
- `realtime.spec.js` opens two browsers on one account; `offline.spec.js` cuts the network and checks the saved pages
  and the locked writes; `outbox.spec.js` blocks the API for a minute, adds three transactions and finds exactly three after it; `layout-shift.spec.js` checks that pages do not jump while their data arrives.
- `long-texts.spec.js` makes every text 40% longer and looks for cut words and pages that scroll sideways, down to 320px;
  `touch-size.spec.js` presses 21px beside the middle of every control on a phone; `showcase.spec.js` opens every shared component in
  every state (`/showcase`, only in the development and test builds); `app-feel.spec.js` checks what moves between two pages, what a
  screen reader hears when the page changes and that a report fits on A4.
- `speed.spec.js` counts what makes the app feel quick: a page asks the API twice at most, a page that was seen asks nothing,
  and the last numbers and a new row are on the screen before the server has answered.

Install the browsers once: `npx playwright install chromium firefox webkit`. Run one file:
`npx playwright test e2e/budgets.spec.js --project=desktop`. A failed run leaves a report in `client/playwright-report`.
Two runs side by side need other ports: `E2E_API_PORT=4200 E2E_APP_PORT=5274 npm run test:e2e`.

## Live smoke test

`npm run test:e2e:live` (in `client/`, config `playwright.live.config.js`) checks the deployed site: `/api/health` and
its version, Swagger, the app and its security headers, the demo account, the rate limit, and the main flow with one
temporary account that it deletes at the end. The workflow runs it after each push to `main`, once Render serves the new
commit and Vercel has deployed it.

## How quick the app feels

`npm run perf` (root folder) builds the app, starts the API with an in-memory database and an account of 5,000 transactions, and
measures in Chrome on a wide screen and on a phone with a processor four times slower: opening the app with a normal, a slow and
a sleeping API, going back to a page, the first dialog, saving, typing, scrolling, layout shifts, the requests and the MongoDB
commands of the Dashboard, and the memory after 80 page changes, compared with 40. What is timed runs five times (the save with
a slow API three times) and the middle one counts; the rest is counted once. The results go to `study/perf/`, which git ignores. `--screens=phone --only=open,save --runs=3` measures a part, and `--from=<folder>` another
copy of the project.

`npm run perf:api` asks the API alone, with an account of 5,000 and one of 50,000 transactions: how long each question takes, one
at a time and ten at once, and how much memory the server needs.

The browser can be told to make its processor four times slower, but on some computers that brake makes the layout of a page 15
times slower. So the brake is tried on a page of its own before every step and set to what really is about four times
(`scripts/perf/slower.mjs`). The real number stands in the result.

Run nothing else at the same time. Milliseconds depend on the computer, so they are never part of the CI: there the first
download (`npm run size`), the requests and the elements of a page, its layout shift and the MongoDB commands are counted.

## Accessibility and performance audits

- **Lighthouse** (first visit, production build, <!-- facts:lighthouse.date -->26 December 2026<!-- /facts -->): desktop performance <!-- facts:lighthouse.welcome.desktop -->99<!-- /facts --> on `/welcome`
  and <!-- facts:lighthouse.dashboard.desktop -->91<!-- /facts --> on the Dashboard; on a throttled phone <!-- facts:lighthouse.welcome.phone -->92–98<!-- /facts --> and <!-- facts:lighthouse.dashboard.phone -->61–81<!-- /facts -->; Accessibility, Best Practices and SEO 100 on both
  pages. The numbers of 2 November are in [review/final-review.md](review/final-review.md).
- **axe**: 0 violations of any impact on 28 pages × 2 themes in a one-off sweep on 1 November
  ([review/baseline.md](review/baseline.md)).
- **npm audit**: no high or critical advisory; 0 advisories in the client's production dependencies.

## Rules

- A test is never deleted or weakened to make a run green; a test is only changed when the test itself is wrong.
- Every behaviour bug fixed in the final review first got a test that failed.
- Coverage thresholds live in each `vitest.config.js`, so CI fails when they drop.
