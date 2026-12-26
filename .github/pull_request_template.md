## What and why

<!-- What this pull request changes, and the reason. Link the issue if there is one: "Closes #12". -->

## How to check it

<!-- A Postman request or the steps in the browser -->

## Screenshots

<!-- Only when the interface changes: before / after, light and dark, desktop and phone if the layout changed. -->

## Checklist

- [ ] Branch from an up-to-date `main`; Conventional Commits messages
- [ ] `npm run ci:local` is green (every step of the CI, on your computer)
- [ ] Documents: `npm run docs:sync` run; a new feature is in both READMEs and in the changelog
- [ ] i18n: every new text goes through `t()` and exists in every language
- [ ] API change: Swagger comment, `docs/api-plan.md` (and `docs/erd.md`), tests for 200 / 400 / 401 / 404 / 409
- [ ] Interface change: colors, fonts and spaces from the tokens in `client/src/styles`, screenshots above
