# Changelog

All notable changes to Ledgerling are written down here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- The app stands in the same valley as the landing page: photos of rice terraces in the light of the hour behind the head of every page,
  a glass thing for each, pictures of its own for categories, wallets, goals and notifications, and one sheet of paper for the rest.
  Settings has a choice for the light, and a new account follows the light or dark theme of the device.
- One sheet for everything that is written down: expense, income, set aside, take back, borrow, lend, pay back and collect.
- Each savings goal is one of fourteen landscapes that grow with the money in it.
- Notifications on the phone and the computer, also while the app is closed, in the language of each device: an evening without an entry,
  a recurring transaction the evening before, a debt three days before and on its day, a summary of the month, and everything the
  app already told. Eight switches, quiet from 22:00 to 7:00, and a button that sends one to try.
- A recovery code of 16 letters and digits replaces a forgotten password, without a mail service. An admin can give out a link that works
  once, for 30 minutes.
- A backup of the whole book in one file, and the way back: first what is in it, then add or replace, all of it or nothing.
- The Admin page can log an account out everywhere, delete it, appoint admins, stop taking in new people, write to everybody and refresh
  the demo; it shows how full the database is and keeps a log for a year. There is one owner, whom nobody can touch.
- An Android app (an APK that opens the site over the whole screen), and the page that proves both belong together.
- A first visit is in the language of the device when it is one of the eight.
- API: 17 more endpoints for all of this (81 to 97 in `docs/api-plan.md`).

- Debts: money you borrow or lend, with the person, the amount, the wallet, the day, a due date and a note. A debt is paid
  back or collected in as many payments as needed, on the Debts page or in the transaction form, never more than what is
  left, and it is settled by itself when nothing is left. Interest is a transaction of its own. Debt transactions move the
  balance of a wallet and carry a "Debt" label, but they never count as income or expense.
- A third category group, Debt, with four default categories (borrow, repay, lend, collect) that can be renamed but not
  deleted. An own debt category works like one of these four.
- Three numbers for every wallet: the actual balance, what is set aside for savings and what is available.
- A warning in every form that takes money out of a wallet when the amount is more than what is available there. It can
  still be saved.
- Dashboard: the money available, what is still to pay and to collect with the list behind each number, and the total
  expense split into what was spent and what was set aside.
- Expense chart by day: every day of a month as a column, spent and set aside in two colors, and the transactions of a day
  after a click on it.
- API: `/api/debts` (list, create, read, change, delete) and `GET /api/stats/daily`.
- API: `GET /api/dashboard` answers everything the Dashboard shows of a month in one request, and `GET /api/lookups` the lists
  that forms and filters choose from (categories, wallets, templates, tags). `GET /api/transactions?totals=true` sends the
  totals of the filtered month along.
- A recurring rule can have a wallet of its own. Without one it uses the default wallet, as before. When its wallet is archived or
  deleted, it goes on in the default one.
- One big number at the top of the Dashboard instead of six cards, and a night that turns into morning while the server wakes up.
- Transactions as a book: rows under the name of their day with its sum, the note, the amount and the category changed in the row, a range chosen with Shift.
- The keyboard: J and K go through the list, E, X and Delete change a row, G and a letter opens a page. `?` lists all keys, with
  a search.
- The search also finds categories, wallets and people. "coffee 35k" adds an expense, "350000/3" is worked out.
- Every amount field works out sums such as `45k+30k`.
- A right click on a row or a card opens the menu that the three dots open.
- On a phone: sheets that follow the finger, rows that can be pulled to
  the side, a long press that selects, a pull that refreshes the installed app, and charts over the whole screen when the phone
  is turned.
- Charts can be read with the arrow keys and a finger, compare with the period before, and have their numbers as a table.
- A form that was not sent is still there after a reload or a new login.
- A card that fails says so in its own place and can be tried again; the rest of the page goes on.
- A screen reader says the name of the page that opens, and the app works in a high contrast theme of the system.
- API: the monthly report has the days of the month before (`previousDailyExpense`), the yearly report the expense of the same
  month a year before (`previousExpense`), and `GET /api/transactions?days=true` the sum of each day.
- An edit that would overwrite a newer one from another device is refused, and the newest data is shown.
- API: `/api/v1` (`/api` stays the same), `Idempotency-Key` for every POST, `version` for every edit, `ETag` and 304 for every
  question, `X-Request-Id` in every answer, and `GET /api/ready`.
- `npm run migrate` brings an existing database up to date, and `npm run perf:api` measures the API alone, with 5,000 and 50,000
  transactions.
- `npm run perf`: measures in a real browser, with 5,000 transactions, how quickly the app opens, saves, scrolls and types,
  on a computer and on a slow phone.
- A new landing page: one day of money, from a night of "Where did all the money go?" through the morning mist to a quiet night,
  over a valley of rice terraces that turn into the chart of a month. It is there before any code runs, and weak devices,
  reduced motion and saved data get still pictures.
- "Try the demo" opens the app at once with sample numbers, also while the server is still waking up.
- Transactions can be added, changed and deleted without a network or while the server sleeps. They show at once, wait on the
  device and are sent as soon as the server answers, each of them exactly once. What another device changed in the meantime is asked about.
- `npm run setup` and `npm run demo` in the root folder: the whole app with sample data on your own computer, without a
  database, an account or a `.env` file.
- `npm run ci:local`: every step of the CI on your own computer, in a clean copy of the project.
- `npm run quality`: copied code, import cycles, code nothing uses and files that are too long fail the CI.
- `npm run docs:sync` writes the tables, diagrams and numbers of the documents from the code; `docs:check` and
  `docs:links` find what no longer matches or opens.
- `GET /api`: a public front page of the API with links to Swagger UI, the health check, the app and the code, so
  the base URL no longer answers 404. The bare server address now opens Swagger UI.

### Changed

- The menu is one line at the top that floats while the page scrolls; on a phone the bar at the bottom has the four pages of every day,
  the plus, and "More" for the rest.
- The settings stand on one page. Old addresses still lead to their part.
- A session lasts 90 days and renews itself, instead of ending after seven.
- The logo always turns, except with reduced motion.
- The app draws its icons itself. The library for them and one of the two fonts are gone.
- When the database is 80% full no new accounts are taken in; everybody else goes on as before.

- The app is written in TypeScript too, and knows the answers of the API from its description: a change on one side that the other
  does not follow fails the CI.
- The charts are drawn by the app itself instead of a library, which makes the pages with charts lighter.
- The texts of the landing page and the admin page are only downloaded there.
- The theme changes from its button like a coin that grows, in under half a second.
- An amount never breaks into two lines; a long one gets smaller.
- A new account is first asked how much money it has, so its balance does not start below zero, and its first steps stay on the
  Dashboard until they are done or closed. The first transaction is written right there.
- The month on the Dashboard begins with what was really spent; what was set aside stands below it.
- A search that finds nothing in a month offers to look in every month.
- On a phone, import and export are behind one button that says what they are.
- The demo says that everybody shares it, before it opens and in the forms where something is entered.
- Colors, fonts, corners and spaces stand in three files, and `npm run lint` finds a value that stands anywhere else.
- Reports are printed on A4 without the frame of the app.
- The server is written in TypeScript, which Node.js runs without a build step, and cut by feature. Every route is written down
  once, with the zod schemas of what comes in and goes out; the checks and Swagger UI are made from that.
- Every write is one MongoDB transaction: all of it is saved, or nothing. The database has to be a replica set, which every Atlas
  cluster is.
- The sums of each month are kept beside the transactions and made again by every write that touches the month, so pages stay
  quick with tens of thousands of transactions.
- A device that was away hears what it has missed instead of loading everything again.
- Goals are now Savings, at `/savings` (the old `/goals` address leads there). Money is set aside from a wallet, at most
  what is available there; it stays in the wallet and shows as a "Savings" line in the expenses. Taking money back undoes
  both. Goals and contributions made before keep their amounts and count in the default wallet.
- The budget alerts of the Dashboard list every budget of the month, the most used first, with what was spent, what is
  left and one of three states: under control (below 80%), near the limit (80% to 100%) and over budget.
- New accounts start with 19 default categories in three groups and a cash wallet, named in the language of the app. The
  categories of existing accounts stay as they are; missing default ones are added once.
- Amounts are written `2.000.000đ` in Vietnamese.
- The demo account has debts and savings set aside from its wallets.
- The CI runs once per change instead of twice, tests Chrome in four parts at the same time, and repeats the unit tests on
  New Year's Eve, a leap day and other difficult days in two time zones. Packages with known vulnerabilities are updated.
- The app opens with the last numbers, kept on the device for seven days, also while the server is still waking up; they are
  replaced as soon as the new ones are there. A page that was seen before is there at once and asks the server again only
  when something changed or after ten minutes. Another device that changes something still updates it within a second.
- A new, changed or deleted transaction shows at once. When the server refuses it, the list goes back to what it was, and the
  form opens again with everything that was typed as long as its page is still open. "Undo" after deleting also works when the
  page was left. Closing the app while something is being saved asks first, and nothing is lost.
- Nothing jumps while a page loads: its titles, labels and buttons are there at once, and every number, card and chart comes
  into the place that was kept for it.
- On a phone the messages stand above the + button instead of over the bell and the menu, and the connection status stands
  under the name.
- A second click of a double click, or a key that is held down, no longer presses what has just come under it.
- A page asks the API at most two questions (the Dashboard asked six), and the Dashboard needs at most 15 MongoDB commands
  instead of 50.
- The first download of JavaScript is a third smaller. Dialogs, charts, movements and the real-time connection come when they
  are needed, or when the browser has nothing else to do. What many pages share is one file instead of dozens, so the app opens
  about a quarter faster.
- The fonts are files of the app instead of Google Fonts, and the pictures of the landing page are WebP. No other website is
  asked for anything.
- A page no longer fades in, and a finger leaves nothing lit behind.
- Forms, dialogs, cards, lists and charts are built from one set of shared parts, and the keyboard focus looks the same
  everywhere.
- A month that is still running is compared with the same days of the month before, in the report and in the insights, no longer
  with the whole month. The forecast of a budget counts a rent or a bill once and carries on only the everyday expenses.
- A form says what is wrong with every field at once, under the field, and only after somebody tried to send it.
- Deleting a budget, a category, a template or an entry of a history asks in the same dialog as everything else. A wallet with a
  history cannot be deleted, so its dialog offers to archive it.
- On a phone the filters of the transactions stay behind one button that says how many are set. Searching counts the results.
- The calendar of the report ranks the days against each other, marks today and says nothing about the days ahead.
- Vietnamese dates are written `25/12/2026` and short amounts `450k`, `18,3tr`, `1,2 tỷ`.
- New accounts need a password of at least 8 characters. Older, shorter passwords still work.

### Fixed

- Money set aside for a goal in the same moment as the first look at the recurring rules of the day could block the account until the
  server was started again.
- A new transaction whose answer got lost with the network, and that was edited or deleted before the network came back, kept its old
  amount or came back.
- A transaction was lost when the page was closed in the moment after "Save", before the browser had written it down.
- An entry was on screen twice, and counted twice, when the page was opened again before the app had heard that it was saved.
- A key such as Ctrl+K did nothing when it was pressed in the very moment a page came up.
- A new transaction whose answer got lost could be edited over what another device had made of it meanwhile, without a question.
- What was being saved while its page was left was offered again as a draft, although the server had it.
- Two devices could write over each other's amount, day or wallet of a debt.
- What an account had sent in the last days stayed in the browser after a log out and after the account was deleted.
- The export of an account with tens of thousands of transactions took more memory than the server has.
- On a phone, the first tap after typing an amount was lost: the row with the plus and minus keys went away under the finger.
- Small buttons and links were hard to hit with a finger. Everything that can be pressed now takes a touch of 44 pixels.
- Long words, as in French or German, made the page wider than a phone of 320 pixels.
- The month in the head of the Dashboard could not be read over a bright sky.
- When the files of the app do not arrive, the page tries once more by itself and then says what happened, with a button to try again.
  Before, it stayed blank.
- Links inside a sentence, such as "Create one first", had no text and could not be clicked.
- What is left of the income of a month had three names, one of them "Balance", which is also what a wallet holds. It is
  "Income minus expense" everywhere now, and every negative amount has the same minus sign.
- Quick add did not understand "hôm qua" and "hôm nay", and took the interest of a loan for income.
- The command palette showed some rows twice while typing.
- A page could stay on "Loading…" for ever when the connection was lost during its first load.
- A click on the type that was already chosen cleared the category, in the form of a transaction and of a recurring rule.
- A click on the tag the transactions are already filtered by left "Loading transactions…" on the screen for ever.
- Quick add took days before 1970 and texts too long for a note, which the API then refused.
- The label of a debt transaction had the wrong color in the list on phones.
- The CSV import forgot its file when a piece of text was dropped on it, and could show the rows of an earlier file.
- The form of a new budget said that every category already had one while the categories were still loading.
- The amounts of the wallets were white on white on paper, and the number cards of the yearly report did not fit in one row.
- A failed "Mark all as read" emptied the list of notifications without a word.
- Enter and Space, which choose a word in a Japanese, Korean or Chinese input method, already added the half-typed tag or
  ran the first command.
- On a phone, the card with the numbers of an Admin chart stayed on the screen after a touch outside the chart.
- A long list in a small window opened at its first option instead of the chosen one.
- A folded card of the Dashboard became narrower than its column.
- In Firefox, going to another address while the code of a page was still being downloaded led back to the page that was
  being left.
- An error in one page, or a chart whose code could not be downloaded, replaced the whole app with an error screen. Now the
  menu and everything else stay, and only the missing part says so.
- A change made on another device in the moment the app was opening was not shown until the next change.
- The names of the wallets above the list were cut to one letter on a tablet.
- The three first steps of an empty Dashboard can be pressed anywhere, not only on their titles.
- A monthly rule that was moved to a later day of the month added its transaction twice in that month.
- The CSV import read `35.000` as 35, and Quick add `2.350k` as 2,350. Foreign amounts of an import are shown in their own
  currency before they are converted.
- The forecast of a budget multiplied a bill that is paid once a month. It now needs expenses on three days.
- A starting balance could be larger than what the app can add up.
- Log out: an answer that came late could sign the person in again, and the other tabs of the browser stayed open with all
  the numbers. Now they close too, and a new password is taken over by every tab.
- A session that ended since the last visit threw the person out to the landing page without a word. It now says "Session
  expired", and the login comes back to the page.
- A transaction that was deleted came back when a phone closed the app within the five seconds of "Undo".
- Logging in while the demo was still starting could end in the demo.
- The demo opened in the language and the theme of the visitor before.
- A class on one Wi-Fi ran into "Too many requests": the limits have room for many people now, and only wrong logins count.
- The same message no longer stands on the screen several times.
- In Safari, Escape and the arrow keys did nothing in a list that was opened with a click, and a dialog that closed left the
  keyboard at the top of the page instead of on the button that had opened it.
- In Firefox, a second coin of the logo stood in the corner of the window on every page.
- The name of a wallet was cut short beside its buttons, and a long name without a space ran out of a form, or made the whole
  Dashboard scroll sideways on a phone.
- Leaving the file window of the CSV import without a file closed the whole import, and pressing Escape again and again while
  something was being saved took the dialog out of its frame.
- Swagger UI stayed blank: a `$` followed by a backtick in the API description was read as a replacement pattern
  when the docs script was built, which broke it. The text is reworded and a test now compiles the script.
- The bugs of the full audit ([docs/review/ui-audit.md](docs/review/ui-audit.md)): chart
  tooltips on phones and computers, cards bouncing under a resting mouse, the phone top bar, layout shifts while pages
  load, sideways scroll in long languages, very large amounts and long words, a valid session sent to the login page
  while the server restarts, pages that could not load after a deploy or offline, a new version that needed two
  reloads, endless decorations working while nobody uses the page, the first touch of a page with charts, and the
  canonical link of the public pages.

## [1.0.0] - 2026-11-03

The first complete version, an individual final project by Nguyễn Minh Trí. Built between 27 October and
3 November 2026.

### Added

**Accounts and security**
- Register, log in and log out with JWT (Bearer token) and bcrypt password hashes.
- Profile: name, a ready-made avatar or an own photo cropped in the browser, password change.
- "Log out of all devices" through a token version stored in every JWT; a new password does the same.
- Settings for theme (light, dark, system), first day of the week, language and each kind of notification.
- Data export as JSON and account deletion that removes every document of the user.
- Admin page with role-based access: site statistics, the account list, disabling and enabling an account
  (`npm run make-admin` is the only way to create an admin).
- helmet headers, a CORS allow-list, rate limits per visitor, body size limits, refusal of MongoDB operators, strict
  validation on every route, 404 for another user's data, formula-safe CSV export.

**Money**
- Categories (income or expense) with a color and an icon; default categories for a new account.
- Transactions with category, wallet, note, up to 5 tags and a date; months follow Vietnam time (UTC+7).
- Search, filters (month, date range, category, wallet, tag), sort and pagination, kept in the URL.
- CSV export and import (up to 500 rows, with a list of the rows that could not be saved).
- Wallets (cash, bank, e-wallet) with computed balances, transfers between wallets and archiving.
- Quick add that reads text like `coffee 35k #work`, transaction templates, bulk move and bulk delete, undo after deleting a transaction.

**Planning and reports**
- Monthly budgets per expense category with warnings at 80% and 100%, and copying last month's budgets.
- Recurring weekly or monthly rules that create real transactions when due, never twice for the same day.
- Savings goals with deposits, withdrawals and a history.
- Dashboard with the month in numbers, charts, budget alerts, goals and rule-based insights.
- Monthly report compared with the previous month, yearly report and a spending calendar; printable.
- In-app notifications (budgets, goals, recurring transactions, weekly summary) with a bell and a notifications page.

**Interface**
- "Noir" dark design with a "Porcelain" light theme, all values as design tokens; hand-made controls (select, date
  picker, checkbox, file input, toasts, icon picker).
- 8 languages: English, Tiếng Việt, Français, Deutsch, Español, 简体中文, 日本語, 한국어; dates and numbers through `Intl`.
- Command palette (`Ctrl+K`), keyboard shortcuts, breadcrumbs, a guided tour, responsive layout for phones, tablets and wide screens.
- Public landing page `/welcome` with a one-click demo account, SEO tags and share images.
- Accessibility: WCAG AA contrast, full keyboard use, focus management, reduced motion respected.

**Devices**
- Real-time sync between devices with Socket.IO.
- Installable PWA with offline reading of the pages and data already loaded; writes are locked while offline.

**API and documentation**
- REST API of 70 endpoints with Swagger UI at `/api-docs`, a Postman collection, the API reference and the ER diagram.
- README in English and Vietnamese, docs on architecture, database, API, testing and deployment, screenshots of every
  page in both themes, logo files and a social preview image.

**Quality**
- 665 API tests (Vitest, Supertest, in-memory MongoDB) with 94.8% line coverage.
- 847 client unit tests (Vitest, React Testing Library) with 68.4% line coverage.
- Playwright end-to-end tests on the production build: Chrome desktop and phone, the main flows also on Firefox and
  iPhone Safari, axe accessibility checks in both themes.
- ESLint with zero warnings, an i18n key check, a test that keeps the docs in line with the code.
- GitHub Actions: CI on every push and pull request, and a live smoke test after every deploy of `main`.

### Fixed

Found during the final review before submission (43 findings, all fixed; see [docs/review](docs/review/final-review.md)):

- Rate limits counted the proxy instead of the real visitor behind Cloudflare and Render.
- Share links (canonical, Open Graph, Twitter) pointed to the wrong address.
- Bulk actions and the category filter accepted ids of another user's data.
- Amounts with decimals or too many digits, and days that do not exist, were accepted.
- Saved items could briefly vanish from a list; the offline banner could stay after the network came back.
- Focus was lost when a dialog closed; calendar days broke "label in name"; pages jumped while data arrived.
- Flaky end-to-end tests, now steady on Chrome, Firefox and WebKit.

[Unreleased]: https://github.com/minhtriqn05/ledgerling/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/minhtriqn05/ledgerling/releases/tag/v1.0.0
