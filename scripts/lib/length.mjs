// A file nobody can keep in their head gets split. Translations, sample data, generated files and tests may be longer.

const MAX_LINES = 300;
const CODE = /\.(js|jsx|mjs|ts|tsx|css)$/;
const MAY_BE_LONG = [/\/locales\//, /\/api\/schema\.ts$/, /\.test\.\w+$/, /(^|\/)(tests|e2e)\//];

export function longFiles(files, read) {
  return files
    .filter((path) => CODE.test(path) && !MAY_BE_LONG.some((pattern) => pattern.test(path)))
    .map((path) => ({ path, lines: read(path).trimEnd().split('\n').length }))
    .filter(({ lines }) => lines > MAX_LINES)
    .map(({ path, lines }) => `${path}: ${lines} lines, at most ${MAX_LINES}`);
}
