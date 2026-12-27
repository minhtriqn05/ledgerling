# Contributing

Ledgerling is an individual final project by Nguyễn Minh Trí, so the code is written and reviewed by one person. Bug
reports and ideas are very welcome as issues. Pull requests from others are read, but they may wait a while before they
are merged.

By taking part you agree to the [Code of Conduct](CODE_OF_CONDUCT.md).

## Report a bug or suggest a feature

Open an issue with the **Bug report** or **Feature request** form. A security problem never goes into a public issue:
follow [SECURITY.md](SECURITY.md) instead.

## Run the project locally

```bash
nvm use 24         # the version in .nvmrc
npm run setup      # installs all packages
npm run demo       # both with sample data and a MongoDB in memory, on http://localhost:5174
```

To work on the code with your own database, follow [Getting started](README.md#getting-started) in the README. Each side
has its own `.env.example`. Copy it to `.env`, fill it in, and never commit the `.env` file.

## Branches

- Start from an up-to-date `main` and use one branch per change:
  `feature/<name>` for a feature, `fix/<name>` for a bug fix, `docs/<name>` or `chore/<name>` for the rest.
- Keep a branch small enough to review in one sitting. `main` is never force-pushed.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): `type: short summary in the imperative`, in English.

| Type | For |
|------|-----|
| `feat:` | a new feature |
| `fix:` | a bug fix |
| `docs:` | documentation only |
| `test:` | tests only |
| `refactor:` | code that changes structure, not behaviour |
| `chore:` | tooling, config, dependencies |

Example: `fix: keep the month filter when a transaction is deleted`.

## What a change includes

- An API change comes with its Swagger comment, `docs/api-plan.md` (and `docs/erd.md` when a model changes) and tests:
  success, 400, 401, 404 for another user's data and 409 where it applies.
- Every interface text goes through `t()`, with its key in `client/src/locales/en.json` and a translation in every other
  language file. New API error codes get a translation too.
- Colors, fonts and spacing come from the CSS variables in `client/src/styles` (`npm run lint` checks it), following [docs/ui-style.md](docs/ui-style.md).
- No code twice: what a second place needs becomes a shared part. A file has at most 300 lines and a function 60, and
  comments say why, not what. `npm run quality` and the lint check it ([Clean code](docs/testing.md#clean-code)).
- No new library without asking first in an issue.

## Checks before opening a pull request

```bash
npm run ci:local -- --quick     # while you work: lint, unit tests, build, documents and clean code
npm run ci:local                # before the pull request: every step of the CI, in a clean copy
```

Both have to be green. After a change of a route, a schema, a script or a page, `npm run docs:sync` brings the documents up
to date. The browser tests start their own API with an in-memory database; install the browsers once with
`npx playwright install chromium firefox webkit` in `client/`. [docs/testing.md](docs/testing.md) explains every check. A
test is never deleted or weakened to make a run pass.

Then open the pull request and fill in the template, with screenshots when the interface changes.
