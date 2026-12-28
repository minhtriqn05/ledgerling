# Ledgerling – UI Style Guide

This file records the visual decisions for the Ledgerling client.
All values are implemented once as CSS variables, in three layers: `client/src/styles/palette.css` (raw values: the scales, the font, the colors that never change), `tokens.css` (meanings, with the two themes) and `parts.css` (single parts: the scene, the three numbers, charts, the frame).
Components must use those variables and never hardcode colors, fonts, corners or spaces: `client/scripts/design-check.js` looks for it in every `npm run lint`.
The real pages are the reference. `/showcase` has every shared component in every state, on a dev server and in the build for the browser tests only.

## 1. Mood – one valley

**A valley of terraced rice fields, and a sheet of paper in front of it on which the money is written down.**

Principles:

1. **Every page is a corner of the same valley.** On top is the scene, with one glass thing that says what the page is about. Below it a sheet of white paper with round corners comes up, and everything to read stands on the paper.
2. **The light is that of the hour** in Vietnam: night, dawn, noon, dusk. Somebody who likes one of them keeps it.
3. **The number is the hero.** The most important number of a page is the biggest thing on the screen, with the sign of the currency small beside it. A long one gets smaller by itself.
4. **Three numbers, three colors, three pictures, everywhere:** *Available* is jade with the wallet, *Set aside* is gold with the piggy bank, *Actual balance* is white (ink on paper) with the building. The bar of two colors over them shows that the first two make the third. *Available* is always the largest.
5. **Few boxes, much room.** Lists lie on the paper itself. A frame is only there to hold a group together.
6. **Color with meaning:** jade = income and what can be used, coral = expense and trouble, gold = savings and "nearly". An income carries a `+`, so color is never the only signal, and a list of expenses stays in ink: no wall of red.
7. **Short words that speak plainly.** No capitals for whole words, no sentence that only explains the screen.
8. **Readable:** every text color passes WCAG AA (4.5:1) on every surface it sits on, also on the scenes at each of the four hours. axe checks each page in both themes.

## 2. References

| Project | What we take from it |
|---|---|
| [asklepios – Health Metrics Chart](https://dribbble.com/shots/24625901-asklepios-AI-Healthcare-Wellness-App-Health-Metrics-Chart) (strangehelix) | Big numbers next to charts, capsule bars. |
| [Folio – AI Finance Management](https://www.behance.net/gallery/255846073/AI-Finance-Management-Voice-Payments-App-UIUX) | Big balance number, simple charts, pill buttons. |
| [Mera – Smart expense tracking](https://www.behance.net/gallery/256203067/Mera-smart-expense-tracking-from-bank-statements) | "One focal card per screen" and "amount first". |

Earlier directions and what was looked at for them: `docs/brand/inspiration.md`.

### Decision log

| Version | Direction | Why it changed |
|---|---|---|
| v1 | Indigo on cool gray | First draft before seeing the references. |
| v2 | Cream + orange (Mera) | Orange felt too loud for daily use and sat close to the expense red. |
| v3 | Sage green on soft paper | Too dark and muted; the ochre category color was disliked; charts looked like library defaults. |
| v4 | Sky & Mint, pastel | Brighter and softer; charts redesigned in the asklepios style. Felt a bit monotonous. |
| v5 | Sky & Mint + accents | Vivid hero, colored icon tiles, tinted cards. All MVP screens designed. |
| v6 | Sky & Mint, refined + motion | New logo, floating sidebar, banner headers, pill rows, motion, line icons, 8 languages. |
| v7 | Noir, with Porcelain | I wanted a completely new template with a high-end feel. Dark first, aurora hero, pearl buttons, Manrope. The sky and mint live on in the aurora; violet stays out. |
| v8 | Noir, with a place of its own | The same colors, but the app should look like Ledgerling and like nothing else: the terraced rice fields in the light of the hour, the coin, a list like an account book. Fewer boxes, no icon tile on every title, charts drawn by the app itself. |
| **v9 (current)** | **One valley, day and night** | The landing page had a place of its own and the app behind it looked like any dark dashboard. Now both are the same valley: photographed light, paper, glass things, and a day theme that is really bright. The sidebar, the glass panels and the line icons of the categories are gone. |

## 3. Color palette

`:root` is the valley by day. `[data-theme='dark']` is the same valley at night: green-black paper, mist for ink. A new visitor gets what the device prefers (`system`). The night block is inside `@media screen`, so paper always gets ink.

### Controls

| Token | Day | Night | Use |
|---|---|---|---|
| `--color-primary` / `--color-on-primary` | `#0f1c1f` / `#ffffff` | `#eef6f2` / `#0f1c1f` | Primary button, the chosen chip, the chosen day |
| `--color-primary-text` | `#0a6b55` | `#66dfbc` | Links, a tag |
| `--color-primary-soft` | `#f0f6ee` | `#163338` | A tag, a selected row |
| `--color-focus-ring` | `#4a9fe3` | the same | The ring of the keyboard focus |

### Surfaces, text and borders

| Token | Day | Night | Use |
|---|---|---|---|
| `--color-bg`, `--color-surface`, `--color-surface-raised` | `#ffffff` | `#0f2529` | The paper, sheets |
| `--color-surface-muted`, `--color-input` | `#f0f6ee` | `#163338` | Chips, fields, panels on the paper |
| `--color-surface-hover` | `#dfeadb` | `#204248` | A chip under the mouse, the track of a bar |
| `--color-menu` | `#ffffff` | `#1b3b41` | What floats: the menu, the bar of a phone |
| `--color-text` | `#0f1c1f` | `#eef6f2` | Text |
| `--color-text-secondary` | `#53666a` | `#a5bbb8` | The second line of a row, notes |
| `--color-border` | `#dfe8df` | `#234046` | Hairlines between rows |
| `--color-border-strong` | `#7f918c` | `#6f8a88` | The edge of a box to tick, 3:1 |

### Money and feedback

| Token | Day | Night | Use |
|---|---|---|---|
| `--color-income` / `-text` / `-soft` | `#0c7d63` / `#0a6b55` / `#dcf1e7` | `#1b8e70` / `#66dfbc` / `#17443c` | Income, what can be used, a budget that is fine |
| `--color-expense` / `-text` / `-soft` | `#dd5236` / `#ab3219` / `#fde6df` | `#cf4e34` / `#ffae99` / `#452b27` | Over budget, deleting, what went wrong |
| `--color-warning` / `-text` / `-soft` | `#d8921f` / `#7d4f00` / `#fdf0d3` | `#b97b16` / `#f5cb7b` / `#3b3420` | Nearly used up, more than what is available |

The plain one is for bars and fills, `-text` for words, `-soft` for the ground of a pill.

### The three numbers

| Number | On a scene, on the picture of a wallet | On paper | Picture |
|---|---|---|---|
| Available | `--money-usable` `#5fe3bd` | jade | wallet |
| Set aside | `--money-saved` `#ffd273` | gold | piggy bank |
| Actual balance | `--money-actual` `#ffffff` | ink | building |

One component draws them everywhere: `components/ThreeBalances`.

### The scene

The words on a scene, and the shade between them and the picture, follow the light: `[data-daylight]` in `parts.css` sets `--scene-text`, `--scene-shade-1`, `-2` and `--scene-top-1`, `-2`. At dawn the words are ink on a bright mist; at the other hours they are white. At noon and at dusk the shade *multiplies* the picture, so the colors stay clear under it. The light theme never shows the night: after dark it takes the dusk.

### Category colors

`--chart-1` to `--chart-8` are stored on the categories and wallets of the users: they never change. A color is seen in charts, bars and dots. A category itself is known by its glass thing: `CategoryMark` shows one of the pictures in `client/src/assets/app/categories`, under the names of `client/src/utils/categoryIcons.ts` (the server keeps the same names). Without a chosen one the client guesses from the name, so there is never a letter in its place.

### The landing page

It keeps two looks of its own in both themes: `data-tone="noir"` for the night around it and `data-tone="porcelain"` for the bright sheet in the middle. The film brings the colors of its pictures; what stands over it uses `--film-*` in `parts.css`.

## 4. Typography

**Manrope** (variable, 400–800) for everything, from the smallest note to the biggest number. The file is part of the app (`client/src/styles/fonts.css`) with a stand-in of the same width, so nothing jumps when it arrives. Chinese, Japanese and Korean letters come from the system, picked by `<html lang>`.

| Token | Size | Use |
|---|---|---|
| `--font-size-xs` | 12px | Captions, the axis of a chart |
| `--font-size-sm` | 14px | The second line of a row |
| `--font-size-note` | 15px | Chips, small buttons, notes |
| `--font-size-md` | 16px | Body text, buttons, fields |
| `--font-size-row` | 17px | The name and the amount of a row |
| `--font-size-lg` | 20px | Small titles, amounts on a card |
| `--font-size-title` | 23–32px | The title of a part of a page |
| `--font-size-2xl`, `-3xl` | 34, 44px | Large headings |

Titles and big numbers are semibold and set tight (`--letter-spacing-title` −0.035em, `--letter-spacing-number` −0.055em). Digits have one width in tables and lists (`tabular-nums`).

## 5. Spacing, corners and shadows

- 4px scale: `--space-1` 4 · `2` 8 · `2h` 10 · `3` 12 · `3h` 14 · `4` 16 · `4h` 20 · `5` 24 · `6` 32 · `7` 48 · `8` 80 (px).
- Corners: `--radius-xs` 4 · `sm` 10 · `md` 14 · `tile` 18 (fields, a switch of several parts) · `row` 20 (a row under the mouse) · `lg` 24 · `panel` 26 (glass over a scene) · `card` 30 (a fund, a wallet, a debt) · `sheet` 34 (sheets, the paper) · `full` (buttons, chips).
- `--control-height` 48px for buttons and fields. Everything a finger can press is at least 44px high and wide, also where it looks smaller (`--touch-size`, `client/e2e/touch-size.spec.js`).
- Only what floats has a shadow: `--shadow-sm` the chosen part of a switch · `--shadow-md` the menu · `--shadow-lg` sheets.

## 6. Motion

Library: `motion` (`motion/react-m`), downloaded right after the first paint; until then, and with reduced motion, things are simply there (`components/Motion/useStill.ts`). The curves are `--ease-out`, `--ease-settle` (what flies in and comes to rest) and `--ease-pop` (a small overshoot); the durations `--duration-fast` 160ms, `--duration-base` 240ms and `--duration-slow` 380ms.

Five rules come before the list below:

1. Only `transform` and `opacity` move.
2. A page that stands still costs nothing: the logo is the one thing that always turns.
3. Words and numbers never hang on the scrolling. They are there from the first frame.
4. What is there already does not appear again: going back to a page shows it at once.
5. Pressing "Save" changes the screen at once, and every movement can be interrupted.

- **Logo:** the coin turns slowly, all the time, in and out of the app; out of the window it waits. The mouse opens it into its four L, a press tosses it (`docs/brand/README.md`).
- **The glass thing of a page** (`components/GlassObject`): leans towards the mouse and hops when it is pressed. The coin of the Dashboard is drawn live with WebGL and can be pulled round with a finger. It starts as a picture.
- **Numbers:** the digits of the number a page leads with roll into place like a counter (`components/Amount/RollingNumber.tsx`), from the old number to the new one after something was saved.
- **Something was saved** (`components/Entry/savedEffects.ts`): a coin flies from the button to the number it changes, and leaves fall when a debt is settled or a goal is full.
- **A savings goal** changes its landscape with every deposit (`components/FundScene`).
- **Page change:** the content rises a little without a fade. "See all" takes the title of a part along to the top of its page (`client/src/utils/carryOver.ts`).
- **Sheets:** come up from the bottom on a phone and follow the finger that pulls them down (`client/src/hooks/useSheetDrag.ts`). The step back of the phone closes the open sheet first.
- **Charts:** grow in once, the first time they are seen.
- **After 8 seconds without any input** the endless decorations of the public pages stop where they are (`client/src/utils/idleDecorations.ts`).
- **prefers-reduced-motion:** `MotionConfig reducedMotion="user"`, `useStill()` in the components and a rule in `global.css` stop all of it, the logo too.

## 7. Layout

- **The scene** (`components/Scene`): six corners of the valley, each in four lights (`client/src/assets/app/scenes`). Only the picture that is needed is loaded, and it is kept on the device from then on.

| Page | Corner | Glass thing |
|---|---|---|
| Dashboard | valley | coin |
| Transactions | village | arrows |
| Savings | fields | piggy bank |
| Debts | hills | rings |
| Budgets | slope | jar |
| Reports | summit | bars |
| Wallets | fields | wallet |
| Categories | village | tiles |
| Recurring | slope | loop |
| Notifications | hills | bell |
| Settings | summit | gear |
| Admin | summit | shield |
| Page not found, no connection, an error | slope | compass |
| Login, Register | the whole window | coin |
| Forgot password, recovery code | the whole window | key |

- **The menu** (`components/AppLayout/Menu.tsx`): one line at the top, on the scene. The logo, the pages of every day, "New entry", the search, the bell and the person. When the page scrolls it lets go of the edge and floats. When the words of a language are too long for the window, the button becomes a plus and then the name beside the logo goes.
- **A phone and a tablet (960px and less):** the logo, the bell and the person at the top; under the thumb a bar with Dashboard, Transactions, the plus, Savings and More.
- **More** (`components/More`): a sheet with every other page, the theme, the light over the valley, and the way out.
- **The paper:** `--page-width` 1240px, `--gutter` 18–72px beside it. Parts of a page stand under each other with a wide gap and a line between them (`components/PageSection`); in `SideSection` the title has a column of its own.
- **Search** (`components/CommandPalette`): Ctrl+K, Cmd+K or `/`. Pages, commands, transactions, people. "coffee 35k" is written down from there.
- **Keys:** J and K go through a list, E, X and Delete change the row, G and a letter opens a page; `?` lists them all.
- **Breakpoints:** 960px (the bar of a phone), 700px (one column, sheets from the bottom), 374px (very narrow phones).
- **Print:** white paper with ink, without the scene and the menu, and no row cut in two.

## 8. Screens

- **Dashboard:** what can be used, as the one big number, with what is set aside and the actual balance. Then what came in and went out this month and what is still to pay and to collect, the spending by day or by month, the budgets, what was written down last, the savings goals and the wallets.
- **Transactions:** a book: rows under the name of their day with the sum of the day. A press opens the details, a right click or the three dots a menu, a finger pulls a row aside to delete it. Search, filters, and work on many rows at once.
- **The entry sheet** (`components/Entry`): the one place where money is written down, for all eight kinds: expense, income, set aside, take back, borrow, lend, pay back, collect. The amount first, then chips instead of lists. A whole sentence like "coffee 35k yesterday" fills in everything below it. Tags, repeating, templates and interest wait under "More details".
- **Savings:** each goal is a landscape that grows with the money in it, one of fourteen (`components/FundScene`). Its sheet has the deposits, the wallets that hold the money and how much is needed each month.
- **Debts:** two columns, what is to pay and what is to collect, a card for each person with a bar of what is paid. Settled ones fold away at the bottom.
- **Budgets:** the fullest first, a bar in jade, gold or coral, and the state in words: under control, nearly used up, over.
- **Reports:** the month, the year or a calendar whose green gets deeper the more was spent on a day.
- **Wallets:** each on a picture of its own with the three numbers, and the transfers below.
- **Settings:** everything on one page in five parts; an address like `/settings/data` scrolls to its part. What is changed is saved at once.
- **Admin:** how much is going on, the people, the site as a whole and the log.
- **Login, Register, Forgot password:** the form on a sheet of paper over the whole valley.
- **Landing page** (`/welcome`): one day of money, and the further somebody scrolls, the lighter it gets. Behind it stands one canvas (`pages/welcome/film`, WebGL 2 without a library) with photos of the valley at four hours and a map of how far away every point is. A device that cannot keep up gets a smaller picture, then the still one, and one without a graphics card has the still one from the start (`utils/graphicsCard.ts`). The build draws the page as HTML in advance (`client/scripts/pagesInAdvance.js`), so its words are there before any code.
- **While the server wakes up** the night turns into morning, as fast as it took the last times (`components/WakingScene`).

## 9. Components

The parts of every page: `Page`, `PageHeader` (the scene with the glass thing and the number), `PageSection`, `SideSection`, `TwoSections`, `ControlList` (a line that changes one thing), `TransactionLine`, `Facts`, `EmptyState`, `ErrorState`, `LoadingState`. The buttons: `Button` (primary, secondary, danger; on a scene light or glass; `size="sm"`), `IconButton`, `Chip`, `SegmentedControl`, `Switch`.

- **Sheets and questions:** `Modal`, `ConfirmDialog` and `MessageDialog` stand on one `Dialog`, a native `<dialog>`. Escape, the X, a press beside it and the step back close it, and the focus goes back to where it was. There is no "Cancel" button. The one button that saves stands at the bottom and never scrolls away.
- **Deleting** asks first in a `ConfirmDialog` that names what goes and what happens to the money. The exception is a transaction, which is deleted many times a day: it goes at once, and the message offers Undo for five seconds.
- **Forms** (`components/Form`): nothing is marked while somebody is still filling it in; after the first try every wrong field says so under itself, and the first one gets the focus.
- **No browser defaults:** `Select`, `DatePicker`, `MonthPicker`, the file field and the checkboxes are drawn by the app, look the same in every browser and follow the chosen language. All of them work with the keyboard.
- **Messages** (`components/Toast`): a small dark pill at the bottom, on a phone above the bar; over a sheet they are at the top.
- **Notifications on the device:** those of the system. Where none can come, `components/Push` draws one to look at.
- **Icons:** the app draws its own (`components/icons`), with a line of 2px and round ends. Pictures of things (categories, notifications, the glass things) are images.

## 10. Charts

The app draws its charts itself, with a little SVG and CSS: no library, and a change of the theme needs no new drawing. What they share is in `components/Chart`: the axis, the grid, the card with the numbers of a point, and `useCursor` (the mouse, the finger, the arrow keys). The paths come from `client/src/utils/chartPaths.ts`.

- **Spending by day or by month** (`SpendingBars`): jade (`--chart-spent`) is what was really spent, gold (`--chart-saved`) on top of it what was set aside. The whole month fits on a phone. A press on a column shows its transactions.
- **By category** (`components/CategoryBars`): a ranked list with bars, beside what it was at the same time last month.
- **Reports:** the daily expense as a line over the thin dashed line of the month before; the year as pairs of income and expense; the calendar in four greens (`--heat-1` to `--heat-4`).
- **Looking at a point:** a chart is one Tab stop, a slider for a screen reader, which reads the numbers of each point. The card stands over the chart, so it covers no bar.
- Never two y-axes in one chart; text always uses text colors; only what a line is compared with is dashed.

## 11. Where things live

| File | What it holds |
|---|---|
| `client/src/styles/palette.css`, `tokens.css`, `parts.css` | Every design value, in three layers |
| `client/scripts/design-check.js` | Finds a color, a font, a corner or a space that is not a token |
| `client/src/styles/global.css` | Base page styles, the focus ring, checkboxes, how large a thing is for a finger |
| `client/src/styles/modes.css` | The page while the theme changes, in a high contrast theme, and on paper |
| `client/src/styles/fonts.css`, `client/src/assets/fonts/` | The font and its stand-in |
| `client/src/assets/app/` | The scenes, the glass things, the pictures of categories, goals and wallets |
| `client/src/components/` | Shared React components used by the real pages (§9) |
| `client/src/components/AppLayout/` | The frame: the menu, the bar of a phone |
| `client/src/utils/format.ts` | Money, number and date formatting (follows the language) |
| `client/src/i18n/`, `client/src/locales/` | i18next set-up and the translation files |
| `client/src/utils/cssVar.ts` | Reads a token in JavaScript |
