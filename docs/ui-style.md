# Ledgerling – UI Style Guide

This file records the visual decisions for the Ledgerling client.
All values are implemented once as CSS variables, in three layers: `client/src/styles/palette.css` (raw values: the scales, the fonts, the colors that never change), `tokens.css` (meanings, with the two themes) and `parts.css` (single parts: buttons, hero, charts, frame).
Components must use those variables and never hardcode colors, fonts, corners or spaces: `client/scripts/design-check.js` looks for it in every `npm run lint`.
The real pages are the reference. `/showcase` has every shared component in every state, on a dev server and in the build for the browser tests only.

## 1. Mood – "Noir"

**A private bank at night: dark, quiet and expensive, with a little light where it matters.**

Principles:

1. **Dark first.** A near-black canvas with floating panels. A new visitor gets Noir, whatever the device says. Porcelain (§3b) is a full choice.
2. **One lit hero per page.** The aurora (emerald and ice) falls from the top edge of `PageHeader`. Everything else stays dark and calm.
3. **Controls are monochrome.** The primary button is pearl on Noir and ink on Porcelain. Color belongs to the data, the hero and the wallets.
4. **Physical surfaces.** Panels have a thin edge, a lit top and a tight shadow; gradients have a fine grain, so they never show bands. A soft light follows the mouse over a card.
5. **Big and light.** The number a page leads with is large and thin (weight 300): it needs no bold to be read first.
6. **Color with meaning:** green = income, coral = expense, category and wallet colors = identity. Amounts always carry `+` / `−`, so color is never the only signal. A list is mostly expenses, so they stay in the text color: no wall of red.
7. **Soft shapes:** 24px cards, 32px hero and sidebar, pill buttons and chips, capsule chart bars, smooth curves, line icons.
8. **Readable:** every text color passes WCAG AA (4.5:1) on every surface it sits on. axe checks each page in both themes.

## 2. References

| Project | What we take from it |
|---|---|
| [porto-exp.vercel.app](https://porto-exp.vercel.app/) | The starting point of v7: dark floating panels, a hero with the key numbers, a right rail, a top bar, pastel capsules. See `docs/brand/inspiration.md`. |
| [asklepios – Health Metrics Chart](https://dribbble.com/shots/24625901-asklepios-AI-Healthcare-Wellness-App-Health-Metrics-Chart) (strangehelix) | Chart style: capsule bars on tracks, smooth lines with fading fills, big numbers next to charts. |
| [Folio – AI Finance Management](https://www.behance.net/gallery/255846073/AI-Finance-Management-Voice-Payments-App-UIUX) | Big balance number, simple charts, pill buttons. |
| [Mera – Smart expense tracking](https://www.behance.net/gallery/256203067/Mera-smart-expense-tracking-from-bank-statements) | "One focal card per screen" and "amount first". |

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
| **v8 (current)** | **Noir, with a place of its own** | The same colors, but the app should look like Ledgerling and like nothing else: the terraced rice fields in the light of the hour, the coin, a list like an account book. Fewer boxes, no icon tile on every title, charts drawn by the app itself. |

## 3. Color palette (Noir)

A part of a page marked `data-tone="noir"` gets these values in both themes: the sidebar, the hero, the wallet cards, the landing page, the login.
The block is inside `@media screen`, so paper always gets the ink colors of Porcelain.

### Controls

| Token | Value | Use |
|---|---|---|
| `--gradient-button` | `#ffffff` → `#dfe7e5` | Primary button and the floating + (ink text 15:1) |
| `--color-primary` / `--color-on-primary` | `#f2f5f4` / `#0a0e10` | Fills: a checked box, the chosen day, the skip link |
| `--color-primary-text` | `#a4dcf7` (ice) | Links, an active icon, the edge of a field with the focus |
| `--color-primary-soft` | `#16282f` | Tags, selected rows |
| `--color-focus-ring` | ice 32% | The 3px ring of the keyboard focus |

### The aurora (the same in both themes)

| Token | Value | Use |
|---|---|---|
| `--aurora-emerald` / `--aurora-ice` | `#2fc79c` / `#4f9ff0` | The lights of `components/Aurora`: soft gradients, top left and top right. They stand still. |
| `--color-hero-base` | `#0b1012` | What the lights fall on |
| `--color-hero-text` / `-soft` | white / white 78% | Text on the hero |
| `--logo-gold-*`, `--logo-jade-*` | tip → mid → base, plus `-edge` | The glass coin of the logo: two gold L and two jade L |
| `--logo-light`, `--logo-halo`, `--logo-glow` | white, gold 30%, `#ffd979` | The light on the glass, around the coin and inside its hole |
| `--gradient-progress` | `#6fe3bd` → `#7cc4f5` | The thin bar along the top, the 404 |
| `--texture-grain` | a noise SVG | Over the aurora and the canvas, at 5–9% |

### Surfaces, text and borders

| Token | Value | Contrast on it | Use |
|---|---|---|---|
| `--color-bg` | `#07090b` | text 18.4 | The canvas behind the floating panels, with two soft lights (`--ambient-1`, `--ambient-2`) |
| `--color-surface` | `#0f1316` | text 17.2, muted 6.9 | Cards, sidebar |
| `--color-surface-raised` | `#151a1e` | text 16.1, muted 6.5 | Dialogs, menus, toasts, tooltips |
| `--color-surface-muted` | `#171c20` | text 15.8, muted 6.3 | Rows, tracks |
| `--color-surface-hover` | `#1e252a` | text 14.3, muted 5.7 | A row under the mouse, a chosen tab |
| `--color-input` | `#0b0e11` | – | The inside of a field: a little deeper than the card |
| `--color-text` / `-secondary` / `-muted` | `#f4f6f5` / `#bac3c4` / `#949fa1` | – | Main text and numbers / labels / hints, dates, axis labels |
| `--color-border` / `-strong` | `#20272c` / `#5e6a72` | – | Hairlines / the edge of a field (3:1) |
| `--sheen-card` | white 2.8% → 0 | – | The light that falls on a card from above |

### Income and expense

| Token | Noir | Porcelain | Use |
|---|---|---|---|
| `--color-income` | `#4fd1a1` | `#139a6c` | Chart line, icons, progress bars |
| `--color-income-text` | `#74e0b8` | `#0a7350` | Income amounts as text |
| `--color-income-soft` | `#0f2a21` | `#e2f4ec` | Badge background |
| `--color-expense` | `#ff8a78` | `#e2573f` | Chart line, icons, progress bars |
| `--color-expense-text` | `#ffa494` | `#b5381f` | Expense amounts as text, in the hero |
| `--color-expense-soft` | `#2e1714` | `#fceae6` | Badge background |
| `--color-danger` / `--color-on-danger` | `#c23f2d` / white | the same | Delete buttons (5.2:1) |
| `--color-danger-text` | `#ff9d8c` | `#b5381f` | Validation errors written as text |
| `--color-warning` | `#f19a52` | the same | Bars, icons and 12% tints: a budget that is almost used, more money than what is available |
| `--color-warning-text` | `#f3cdac` | `#755132` | The same written as text or drawn as a small icon (45% of the tone + text color, 6.4:1 or more) |

### Accents and tones

Six accent colors reuse the category hues: `--accent-sky` (chart-1), `--accent-coral` (chart-2), `--accent-teal` (chart-3), `--accent-sun` (chart-4),
`--accent-periwinkle` (chart-5), `--accent-mint` (chart-6). Tints are mixed in CSS with `color-mix()` and follow the theme by themselves:

| Element | Background | Foreground |
|---|---|---|
| Icon tile, category mark | 15–17% tone on the surface, a 1px inner edge of 20% tone | 70% tone + text color |
| Category chip | 10% tone, edge 22% tone, a 7px dot in the tone | `--color-text` |
| Number card (Reports) | 12% tone fading into the surface | money text color |
| Alert | 12% tone | icon 62% tone + text color |

### Category colors

Eight presets in a **fixed order**: sky `#4a9fe3`, coral `#f07d62`, teal `#22ada3`, apricot `#f19a52`, periwinkle `#7d8ce8`, mint `#3db383`,
cornflower `#5d7fd8`, lime `#94c24f` (`--chart-1` … `--chart-8`, the same in both themes).
**These hex values are stored on the categories, wallets and goals of the users: they do not change with a redesign.**
Checked on the Noir surface `#0f1316`: chroma, color blindness (worst adjacent ΔE 9.5), normal vision (22.1) and contrast (3:1 or more) pass; six
hues sit above its lightness band, which is expected for colors chosen for white, and which is fine here because a category is always shown with its name and its icon.

### Category icons

Every category surface shows `CategoryMark`: a line icon from lucide-react on a tint of the category color, in three sizes (`sm` 22px, `md` 32px, `lg` 42px).
The registry is `client/src/utils/categoryIcons.ts` (50 icons in 11 groups; the server keeps the same names). Without a chosen icon the client guesses one
from the name, so a tile never shows a letter. Emoji saved by an earlier picker are shown as the matching line icon; nothing is rewritten in the database.

### Chart helpers

`--chart-bar` `#33424b` (quiet capsules), `--chart-bar-track` `#171d21`, `--chart-highlight-from` → `-to` `#8ff0cd` → `#7cc4f5` (the capsule that is lit),
`--chart-grid` `#1d2428`, `--chart-axis` `#949fa1`. `--pattern-track` (diagonal stripes) is the free part of budget, savings and debt progress bars.

The total expense has two parts, each with its own color, the same in both themes: `--chart-spent` (periwinkle, `--chart-5`) is what was really spent,
`--chart-saved` (mint, `--chart-6`) is what was set aside for savings. In a chart the second part is drawn with `--pattern-saved`, diagonal stripes of the
mint, so the two never differ by color alone.

## 3b. Porcelain, the light theme

The person picks **Light**, **Dark** or **System** in Settings > Appearance or the user menu, or with the two small buttons in the top bar. The result is one attribute on
`<html>`: `data-theme="light"` or `data-theme="dark"`. `:root` in `tokens.css` and `parts.css` holds Porcelain; Noir replaces only the colors.

- **Somebody who never chose gets Noir.** `DEFAULT_THEME` in `utils/theme.ts` and the default of `preferences.theme` on the server are both `dark`. An older account that has `system` saved keeps following its device.
- **In Porcelain the sidebar, the hero and the wallet cards stay dark on purpose.** The look of the app stays the same, on a warm canvas. The landing page and the login look the same in both themes: Noir, with a Porcelain sheet in the middle of the landing page.
- **Before React loads**, a small script in `client/index.html` reads `localStorage['ledgerling.theme']` and sets `data-theme`, so a page never flashes in the wrong colors.
- The choice is kept in localStorage and saved on the account (`preferences.theme`), so it follows the person to another device (`PreferencesSync`).
- **The change itself:** the other theme spreads from the button as a coin, round with a square hole, until it covers the page, in under half a second (`utils/coinReveal.ts`). From the keyboard, with reduced motion or in a browser without View Transitions it is simply there.
- **A high contrast theme of the system** (`forced-colors`) takes every background away. What is chosen gets a line instead, dots, bars and switches keep their color, the pictures go (`global.css`).

| Token | Porcelain | Note |
|---|---|---|
| `--color-bg` / `--color-surface` / `-muted` / `-hover` | `#f3f3ef` / `#ffffff` / `#f6f6f2` / `#eeeee9` | A warm canvas, white cards |
| `--color-text` / `-secondary` / `-muted` | `#101517` / `#454f4d` / `#5c6664` | 18.4 / 8.5 / 5.9 : 1 on white, muted 5:1 or more everywhere |
| `--color-border` / `-strong` | `#e4e4dd` / `#858f8b` | The edge of a field keeps 3:1 on white |
| `--gradient-button` / `--color-on-primary` | `#2a3235` → `#0e1315` / white | The primary button is ink (13:1 or more) |
| `--color-primary-text` / `-soft` | `#0b6a63` / `#e3f1ee` | Deep teal, 6.4:1 on white |
| `--chart-bar` / `-track` / `-grid` / `-axis` | `#a9c5d6` / `#eeeeea` / `#e7e7e1` / `#5c6664` | |

## 4. Typography

- **Font: [Manrope](https://fonts.google.com/specimen/Manrope)**, variable 300–800, for the whole app, numbers included. Full Vietnamese.
- **Headlines of the login, the static pages and the 404: [Newsreader](https://fonts.google.com/specimen/Newsreader)** (`--font-display`), weight 400. Never on a number that matters: the hero figure stays in Manrope.
- Both fonts are files of the project (`client/src/assets/fonts`, SIL Open Font License next to them), described in `styles/fonts.css`: no other website is asked, and they are there without internet. A browser downloads only the alphabets a page needs. Until a font is there, a system font stretched to the same width stands in for it, so no text moves when it arrives.
- Chinese, Japanese and Korean letters come from the system: `:lang(zh-CN)`, `:lang(ja)` and `:lang(ko)` switch both fonts to a stack with the system font of that script; `<html lang>` follows the chosen language.
- Sizes: `--font-size-xs` 12 · `sm` 14 (body) · `md` 16 (card titles) · `lg` 20 · `xl` 26 (stat numbers) · `2xl` 34 (page titles) · `3xl` 44 · `hero` 40–60 (the one number) · `display` 48–96 (the landing page).
- Big numbers: weight 300–500, `--letter-spacing-display` (-0.03em), proportional figures; the unit (`₫`, in Vietnamese `đ`) is about half the size and softer.
- Amounts in lists and tables use `font-variant-numeric: tabular-nums`, so they line up.
- `.eyebrow` (global.css): the small capitals above a number (11px, semibold, +0.09em). Chinese, Japanese and Korean get 12px without the spacing.
- Formatting helpers (`client/src/utils/format.ts`) use `Intl` with the locale of the chosen language; the unit stays VND and dates stay in Vietnam time. Vietnamese writes `2.000.000đ` without a space; the other languages put a no-break space before `₫`, as in `2,000,000 ₫`.
- Short amounts, where a full one has no room (the days of the calendar, chart axes): `13.6M ₫`, in Vietnamese `450k`, `18,3tr`, `1,2 tỷ`. A share that is not zero never says 0%: `<1%`.
- A Vietnamese date is `25/12/2026`, short `25/12`. A month that stands alone starts with a capital letter in every language (`formatMonthTitle`); inside a sentence it is written as the language writes it (`formatMonth`).
- An amount never breaks in two. One that may be long gets smaller instead: `LargeAmount` for the one big number, `FittingNumber` for the numbers of cards (the size comes from the length of the text and the width of the box).

## 5. Spacing, radius and shadows

- 4px scale: `--space-1` 4 · `2` 8 · `3` 12 · `4` 16 · `5` 24 · `6` 32 · `7` 48 · `8` 80 (px).
- Radius: `--radius-xs` 4 (the columns of a chart with many of them, legend swatches) · `sm` 10 · `md` 14 (inputs, nav items) · `tile` 18 (rows, a panel inside a card) · `lg` 24 (cards) · `xl` 32 (sidebar, hero, drawer) · `full` (buttons, pills, chips).
- `--control-height` 42px for buttons and fields; `Button size="sm"` is 32px, in the header of a card.
- Shadows have a negative spread, so they stay tight under the element; on Noir they also carry a 1px lit top edge (`inset 0 1px 0`): `--shadow-sm` cards · `--shadow-md` hover, FAB · `--shadow-lg` dialogs, drawer, tooltips · `--shadow-primary` / `--shadow-danger` buttons.

## 5b. Motion

Library: `motion` (`motion/react-m`), downloaded right after the first paint (the landing page brings it along); until then, and with reduced motion, things are simply there (`components/Motion/useStill.ts`). One main curve, `--ease-out` `cubic-bezier(0.22, 0.61, 0.36, 1)` (plus `--ease-pop` for small "pop" moments), and three durations:
`--duration-fast` 160ms (hover, press), `--duration-base` 240ms (menu pill, cards), `--duration-slow` 380ms.

Four rules come before the list below:

1. Only `transform` and `opacity` move. No `transition: all`, and no moving blur: a soft light is a gradient (`.glow` in `global.css`), which costs nothing to draw again.
2. Inside the app nothing moves without a reason. The endless decorations belong to the public pages.
3. What is there already does not appear again: going back to a page shows it at once, without a fade.
4. A movement can be interrupted: a dialog that closes leaves the page usable at once.

- **Spotlight:** a soft light follows the mouse over a card (`hooks/useSpotlight.ts` tells the card where the mouse is, once per frame; `[data-spot]`). Not on touch screens.
- **Wallet card:** rises 3px, a shadow in its own color, and a band of light crosses it once.
- **Page change:** the content rises 6px in 160ms, without a fade (`AppLayout/PageArea`): what was asked for can be read from the first frame. "View all" on a card takes the title of the card along to the top of its page, and a press on a transaction takes its amount to the details, both in 200ms (`utils/carryOver.ts`); the page can be used meanwhile, and the keyboard never waits for it.
- **Sheets on a phone:** a dialog comes up from the bottom and follows the finger that pulls it down (`hooks/useSheetDrag.ts`). In the installed app a page that is pulled down refreshes (`components/PullToRefresh`).
- **Lists and cards:** in the app they are simply there; a new row or card slides into its place once (`[data-fresh]` in `global.css`).
- **Numbers:** the amounts of the Dashboard run to their new value in 400ms when something changed them, never on opening the page (`CountUp.tsx`).
- **Landing page:** the scroll is the one of the browser, and the film follows it (`pages/welcome/film/camera.ts`); it stops drawing when nothing moves.
- **Hover and press:** primary buttons rise 1px, cards 2px; pressing scales to 0.98. The + turns 90° on hover (only with a mouse: a finger would leave it turned). A rising element keeps the mouse while it is up: a strip under it as tall as its border and its lift, or the list item around a card (which does not move), so a mouse resting on the bottom edge does not make it bounce. Styles for `:hover` exist for a mouse only: the build puts them into `@media (hover: hover)` (`scripts/hoverOnly.js`), so nothing stays lit under a finger.
- **Still pages:** after 8 seconds without any input (mouse, touch, key, wheel, scroll, focus) the endless decorations (coin, band of light, places that wait for data) stop where they are and go on with the next input (`utils/idleDecorations.ts`, `html[data-idle]`): the same picture, almost no processor time.
- **Logo:** in the app the coin stands still. On the public pages it turns once in 16s (in steps of 1/30 s) and a band of light crosses it every 6s (at the pace of a 60 Hz screen); out of the window both wait. On hover or keyboard focus it flips once, tilts, opens into its four L, lights up inside and turns fast; nothing jumps when the mouse arrives or leaves. A press tosses it, and it lands with a ring and small square chips (`docs/brand/README.md`).
- **Menu:** the active pill is measured from the open link and slides between items, so it fits every language. The theme thumb slides too.
- **Charts:** a chart grows in 500ms, the first time it is seen. When somebody comes back to the page the chart is simply there. A skeleton breathes with its opacity; it has the size of what comes, and it is only for the very first time. A page that waits draws everything it knows already (titles, labels, buttons), and only the numbers are missing.
- **Dialogs and drawer:** enter in 240–320ms and leave in 180–220ms, with a fade and a small slide or scale, over a dimmed page.
- **Toasts:** 200ms in and out, from the nearest edge of the window; the others slide together. The page stays as it is.
- **prefers-reduced-motion:** `MotionConfig reducedMotion="user"` in `main.tsx`, `useStill()` in the components and a rule in `global.css` stop all of it; things then appear at once.

## 6. Layout

- **App frame:** a floating dark sidebar (264px, `--radius-xl`, `--frame-gap` 14px around it) on the canvas, the top bar and the main area beside it (content up to 1520px).
- **Sidebar** (`data-tone="noir"`): the logo (a link to `/welcome`) with the live dot, the links in groups that fold, from the things of every day to the ones of now and then (`foldableGroups` in `config/navItems.ts`), and at the bottom the pages about the account, the language, the fold button and the account card. The links scroll by themselves, so the account always stays on screen.
- **Top bar** (wide screens): stays at the top while the page scrolls, the page shows through it, blurred. The breadcrumb on the left; the search (opens the command palette), Quick add, `ThemeToggle` and the bell on the right. On a tablet with the sidebar open (768–959 px) the top bar has no room for the trail: it goes above the page, as on a phone (`TABLET_SCREEN` in `hooks/useMediaQuery.ts`).
- **Active page:** a glass pill in emerald and ice with a thin bright edge, semibold text, an ice icon. The link also gets `aria-current="page"`.
- **Folded sidebar:** the fold button or the `[` key shrink it to 72px: only icons, the name of each in a tooltip on hover and keyboard focus. The choice is kept in localStorage. A tablet (768–959 px) starts folded and remembers its own choice. A phone has no sidebar to fold.
- **Narrow screens (<768px):** the logo, the bell and the face of the account at the top; at the bottom, under the thumb, a bar with five places: Dashboard, Transactions, the + in the middle, Plans, and More, which opens the whole menu above the bar. Escape, a click outside or choosing a link closes it. The bar leaves room for the edges of the phone (`safe-area-inset`).
- **Page header** (`components/PageHeader`): the hero. An optional small line above the title, the title and subtitle, the actions on the right, and `stats` under them: panes of glass from `HeroStat`, or a page's own. It also sets the tab title. The Dashboard has the terraces under it instead of the aurora (`scene`).
- **The terraces** (`components/Scene`): a picture made by code, one for each light of the day in Vietnam (night, dawn, noon, dusk), behind the head of the Dashboard, beside the login, on the 404 and while the server wakes up. A shade in the color of the hour keeps white text readable.
- **User menu** (`components/UserMenu/`): Profile, Settings, Theme (three round icon buttons), Keyboard shortcuts, Take the tour and Log out.
- **Command palette** (`components/CommandPalette/`): Ctrl+K / Cmd+K, or the search button. Pages, commands, transactions, categories, wallets and people. "coffee 35k" adds an expense, "350000/3" is worked out. It is there at once, without a movement.
- **Keys:** J and K go through a list, E, X and Delete change the row, G and a letter opens a page; `?` lists them all, with a search (`components/QuickAdd/shortcutList.ts`).
- **Guided tour** (`components/Tour/`), **top progress bar**, **skip link**, **session expired** dialog, **language switcher**, **breadcrumb**, **back** button, **collapsible cards** (`components/CollapsibleCard/`): as their components describe.
- **Breakpoints:** a list of transactions with 1,240px or more has its filters on the left and the details on the right; ≤1280px the rail of the Dashboard moves under the charts; ≤960px the login in one column; <768px the sidebar turns into the two bars; ≤560px dialogs become sheets. Everything a finger can press is at least 44px high and wide, also where it looks smaller (`--touch-size`, `e2e/touch-size.spec.js`). No horizontal page scroll at any width from 320px, also with texts that are 40% longer (`e2e/long-texts.spec.js`).
- **Paper:** A4 with the ink colors, without the frame, and no card or row cut in two.

## 7. Screens

- **Dashboard:** the terraces in the light of the hour, and on them the money that can be used now, "Available", as the one big number, with the actual balance and what is set aside under it. Then the month as one line of three numbers without boxes: income, expense (how much was spent, how much was set aside), and what is left. Below it two columns, by how soon something needs somebody: on the left the expense chart with a By day / By month switch (§9), Recent transactions and Spending by category; on the right what is still to pay and to collect, the budgets, then Savings and Your wallets, which get a column of their own on a very wide screen. Insights stand under the shorter side, so no column ends in an empty space. The money and the debts are always those of today, so beside the numbers of another month their labels say "now". A card that fails says so in its own place, with a button to try again.
- **Budget alerts** (in the rail of the Dashboard): every budget of the month, the fullest first. The state is written in a small pill (Under control, Close to the limit, Over budget); under it an 8px bar on a striped track, "spent / limit (percent)" and what is left. Green below 80%, yellow from 80% to 100%, red above 100%.
- **Transactions:** the hero with the month picker, Import, Export, Add, and the three totals. Below it a book: the rows stand under the name of their day, which stays at the top while its rows pass and has the sum of the day. A row has the category mark, the note, the category, the tags, the signed amount, and three buttons that wait for the mouse. A double click changes the note or the amount where it stands; a right click, the three dots or a long press open the same menu. Shift selects a range. On a wide screen the filters stand on the left and the details on the right; elsewhere the filters are behind one button that says how many are set, and the details open in a drawer. On a phone a row can be pulled to the side to change or delete it. A debt transaction has a small Debt label next to its category, because no total counts it. A savings line shows Savings as its category and cannot be edited: its details say what deleting it does with the money.
- **Wallets:** the hero with the money available in all wallets, the actual balance and what is set aside, and a thin bar of how the balance is split. Each wallet is a dark metal card lit in its own color: a glass chip with the type icon, the name, the available money as the large number, the actual balance and what is set aside, where it started, money in and out. Below them the transfers; archived wallets last. A wallet with a history cannot be deleted: its dialog says why and offers to archive it.
- **Budgets:** the hero with total, spent and left. Cards with the amount, a 10px bar on a striped track, what is left and the percent, in the same three colors as the budget alerts.
- **Savings** (`/savings`; the old address `/goals` leads here): the hero with what is saved so far and all targets together. Cards with a bar in the color of the goal (green when it is completed), "to go", the deadline, the wallets that hold the money and how much per month, Add money and Withdraw.
- **Debts** (`/debts`): the hero with what is still to pay and still to collect, and the buttons Lend and Borrow. A switch (Open, Settled, All, each with its number) above the cards. A card has a pill with the kind (Borrowed in the expense color, Lent in the income color), the person, what is still to pay or to collect as the big number, a bar with "X paid back of Y" and the state under it, the dates, the wallet and the note, and one button: Pay back or Collect. A settled debt goes quiet and has no button.
- **Recurring:** a list of rows: category mark, the note as the title with the category under it, amount, frequency, next run, a switch, and the three dots.
- **Categories:** Expense/Income/Debt switch with the number of each, cards with a soft light in the category color from the corner, the form in a column on the right. A debt category whose name is another one says which of the four kinds it works as; the four default ones have a small Default pill with a lock and no delete button.
- **Reports:** tabs in a pill. Monthly: number cards with the change from the same days of the month before (income and expense in percent, income minus expense in money), the daily expense as a line with a fading fill over the thin dashed line of the month before, insights, top categories and tags. Yearly: pairs of capsules, with a dash where the expense of the year before was. Calendar: a heat map; the days with an expense are ranked against each other and get one of four shades, so one large bill does not turn every other day pale. Today has a ring, and the days ahead are pale without a word about them. A phone that is turned on its side shows the chart alone, over the whole screen.
- **Notifications, Settings, Admin:** the hero, then their lists and forms in cards. Settings keeps one section at a time, each with its own address; Danger zone stands apart, with a red border.
- **Landing page** (`/welcome`): one day of money, and the further somebody scrolls, the lighter it gets. Night ("Where did all the money go?"), the mist that lifts, one quiet
  thought, a day in five moments with the same example cards as in the app, the terraces that become the chart of a month, a line to try (read on the device,
  sent nowhere), five things made for how people here spend, and the night again. The night is Noir and the sheet in the middle Porcelain, in both themes.
  Behind it stands one canvas (`pages/welcome/film`, WebGL 2 without a library): photos of one valley at four hours, drawn by `npm run terraces`, with a map of
  how far away every point is. A phone loads the film only after the first touch or scroll; a device that cannot keep up gets a smaller picture, then the
  still one. With reduced motion, saved data or no WebGL every scene stands over a picture. The build draws the page as HTML in advance
  (`scripts/pagesInAdvance.js`), so its words are there before any code.
- **Login and Register** (Noir in both themes): half of the screen is the terraces in the light of the hour, with the coin in the sky; they lean a little after the mouse. The form stands beside it, and what is wrong is said at its field. On phones the picture is a band above the form.
- **Page not found, a big error, the server waking up:** the same place. On the 404 the coin has lost its way in the mist, which the mouse or a finger wipes away. While the server wakes up the night turns into morning, as fast as it took the last times (`components/WakingScene`).
- **About, Privacy, Terms:** one card of short text with the title in Newsreader. They follow the theme.

## 8. Components

The real pages use React components in `client/src/components/`: `Button` (primary / secondary / danger, optional left icon, `size="sm"`), `IconButton`, `TextField`, `Alert`, `OverAvailableNote` (an amber note under an amount that is more than what is available in the wallet; it warns, it never blocks), `Card` + `CardHeader`, `CollapsibleCard`, `PageHeader` + `HeroStats` / `HeroStat`, `Aurora`, `ThemeToggle`, `SegmentedControl`, `EmptyState` (the coin over the terraces: rising when nothing is there yet, in the mist when a search found nothing, high up when all is done), `MonthPicker` and `Modal` (a native `<dialog>` over the dimmed page; Escape, the X and a click outside close it; an element with `data-autofocus` gets the focus). `Modal`, `Drawer`, `ConfirmDialog` and `MessageDialog` stand on the same `Dialog`. The buttons of a form or a question stand in one row (`DialogActions`), which they share equally on a phone, and never scroll away: what is above them does (`ModalBody`; `ScrollArea` fades the edge where there is more to see). Small parts that repeat in lists have one component each: `Amount` (with its sign, income in green), `StatusDot`, `Pager`, `SrOnly`.

**Deleting** always asks first in a `ConfirmDialog` that names what goes and what happens to the money, with the focus on Cancel. The one exception is a transaction, which is deleted many times a day: it goes at once, and the message offers Undo for five seconds.

**Form controls – no browser defaults.** Every list, date, file field and checkbox is drawn by Ledgerling, so it looks the same in every browser and follows the chosen language:

- `Form` (`components/Form/`): the parts every form is made of: `AmountField` with its quick amounts, `CategoryField`, `WalletField`, `DateField`, `NoteField`, and `FormDialog` with the buttons. A form only says which fields it has and what is wrong with them: nothing is marked while somebody is still filling it in; after the first try every wrong field says so under itself, and the first one gets the focus.
- `Popover`: the floating card under a field. It is a browser popover, so it shows in the top layer (above an open dialog, never cut off), opens above the field when there is no room below, stays inside the window on both sides and closes on a click outside.
- `PickerButton` (`components/Popover/`): the closed box of `Select` and `DatePicker`. `PeriodPicker`: the round control with two arrows behind `MonthPicker` and `YearPicker`.
- `Select` (`components/Select/`): a combobox button that looks like an input (`field`) or a pill (`pill`), a list with optional group titles, a sliding highlight, a check on the chosen option. Keyboard: arrows, Home / End, Enter / Space, Escape, typing a letter jumps to an option.
- `DatePicker` (`components/DatePicker/`): the field shows the day in the user's language; the calendar has month arrows, weekdays from Monday, today with a dot, the chosen day as a pearl circle, and Today / Clear. Full keyboard support.
- `Switch` (`components/Switch/`): on or off, saved as soon as it is pressed. A form has a checkbox instead, because that is saved with its button.
- **CSV drop zone** (Import dialog; a button on a touch screen, where nobody drags a file), **checkboxes** (global style in `global.css`: an 18px rounded box that fills with `--color-primary`, a bar for "some selected"), and a search box with its own round ×.

**Toasts** (`components/Toast/` + `context/ToastContext.tsx`): small raised cards with a tinted icon tile, the message and a close button. They stand above the + button, where a thumb reaches "Undo" and nothing covers the search, the bell and the main button of the page; over a dialog they are at the top, because the keyboard of a phone may hide the bottom. Any component calls `const toast = useToast(); toast.success('Transaction added')` or `toast.error(getErrorMessage(err))`; `toast.warning` is for something that was saved but is worth a look. The stack is a popover, so it also shows above an open dialog.

## 9. Charts

The app draws its charts itself, with a little SVG and CSS: no library, and a change of the theme needs no new drawing. What they share is in `components/Chart/`: `Plot` (the axis, the grid, the names, the point somebody looks at), `LinePlot`, `ChartCard` (the numbers of a point) and `useCursor` (the mouse, the finger, the arrow keys). The paths come from `utils/chartPaths.ts`. The charts: `pages/dashboard/CategoryDonut.tsx` and `MonthlyExpenseChart.tsx`, `pages/reports/ReportCharts.tsx`, `pages/admin/AdminCharts.tsx`.
In the expense by day (`pages/dashboard/DailyExpenseChart.tsx`) every day is a button. `pages/dashboard/SpendingChart.tsx` holds the switch between day and month, and the device remembers the choice.

- **Expense by month:** tall capsules on a track. The chosen month is lit in `--chart-highlight-from` → `-to`, the others are quiet. No axis or grid: the amount stands above each capsule.
- **Expense by day:** one column per day, at most 22px wide, on a solid hairline grid. Two series: what was actually spent in `--chart-spent` at the bottom, what was set aside in the stripes of `--pattern-saved` on top, with a 2px gap between them. A column stands on the baseline and is rounded only at the top (`--radius-xs`). The legend above the chart has the total of each series. A day without spending says `0₫`, today is bold. One Tab stop for the chart, then the arrows, Home and End; a click or Enter opens the day under the chart with its totals and its transactions (`DayDetails.tsx`). On a phone a column keeps 30px, so the chart scrolls sideways and starts at today.
- **Spending by category:** a ring (inner radius 74%) of rounded segments with 4° gaps, starting at 12 o'clock; the total in the middle; a ranked list with bars next to it.
- **Daily expense (Reports):** a smooth 2px line with a fading fill (28% → 0%), the month before as a thin dashed line, a solid hairline grid, round ticks (0 / 6M / 12M…) from `amountSteps()` (`utils/axisSteps.ts`). Below it the same numbers as a table, folded.
- **Yearly:** pairs of capsules, income and expense, with a legend in the card header.
- **Looking at a point:** the mouse, a finger that moves along the chart, or the arrow keys, Home and End. A chart is one Tab stop, a slider for a screen reader, which reads the numbers of each point. The card stands just above the chart, centred on the point and held inside the width of the chart, so it never covers a bar, the line or the total in the middle. It moves at once (no glide); a touch outside the chart or Escape hides it.
- Never two y-axes in one chart; text always uses text colors; gridlines are solid. Only what a line is compared with is dashed.

## 10. Where things live

| File | What it holds |
|---|---|
| `client/src/styles/palette.css`, `tokens.css`, `parts.css` | Every design value, in three layers |
| `client/scripts/design-check.js` | Finds a color, a font, a corner or a space that is not a token |
| `client/src/styles/global.css` | Base page styles, the lights and the grain of the canvas, the focus ring, `data-hue` (the colors of income, expense and warning), checkboxes, `.eyebrow` |
| `client/src/styles/modes.css` | The page while the theme changes, in a high contrast theme, and on paper |
| `client/src/components/` | Shared React components used by the real pages (§8) |
| `client/src/components/AppLayout/` | The frame: sidebar, top bar, the two bars of a phone |
| `client/src/components/Scene/`, `client/src/assets/scene/` | The terraces in four lights |
| `client/src/components/Chart/` | What the charts share (§9) |
| `client/src/components/Aurora/` | The light of the hero |
| `client/src/pages/dashboard/` | The numbers in the hero of the Dashboard (`DashboardHero`), its charts (§9) and the cards of the rail |
| `client/src/hooks/useSpotlight.ts` | The light that follows the mouse |
| `client/src/utils/format.ts` | Money, number and date formatting (follows the language) |
| `client/src/utils/categoryIcons.ts` | Category icon registry, emoji mapping and the guess from the name |
| `client/src/components/Motion/` | `CountUp`, and `useStill`: may something move now? |
| `client/src/styles/fonts.css`, `client/src/assets/fonts/` | The two fonts and their stand-ins |
| `client/src/components/Select/`, `DatePicker/`, `Popover/` | The form controls that replace the browser's own |
| `client/src/i18n/`, `client/src/locales/` | i18next setup and the 8 translation files |
| `client/src/utils/cssVar.ts` | Reads a token in JavaScript (the preset colors, the room of the top bar) |
| `client/src/pages/welcome/`, `client/src/assets/welcome/` | The nine scenes of the landing page, its film and its pictures (`npm run terraces`) |
| `client/scripts/og-image.html` | The picture of a shared link: `npm run og-image` |
| `docs/brand/` | Logo concepts, comparison, decision and inspiration notes |
