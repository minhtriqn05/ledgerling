// A file nobody can keep in their head gets split. Translations, sample data, generated files and tests may be longer.

const MAX_LINES = 300;
const CODE = /\.(js|jsx|mjs|ts|tsx|css)$/;
const MAY_BE_LONG = [/\/locales\//, /\.test\.\w+$/, /(^|\/)(tests|e2e)\//];

// Longer for a reason that ends: most of their lines describe the API for Swagger, and the schemas of the next version of
// the server take that over. The number is what the file has now: only a new part of the API may raise it.
const UNTIL_THE_API_SCHEMAS = {
  'server/src/config/swagger.js': 756,
  'server/src/routes/transactionRoutes.js': 1011,
  'server/src/routes/goalRoutes.js': 390,
  'server/src/routes/userRoutes.js': 383,
  'server/src/routes/budgetRoutes.js': 347,
  'server/src/routes/categoryRoutes.js': 335,
  'server/src/routes/debtRoutes.js': 332,
  'server/src/routes/walletRoutes.js': 306,
};

export function longFiles(files, read) {
  return files
    .filter((path) => CODE.test(path) && !MAY_BE_LONG.some((pattern) => pattern.test(path)))
    .map((path) => ({ path, lines: read(path).trimEnd().split('\n').length, max: UNTIL_THE_API_SCHEMAS[path] ?? MAX_LINES }))
    .filter(({ lines, max }) => lines > max)
    .map(({ path, lines, max }) => `${path}: ${lines} lines, at most ${max}`);
}
