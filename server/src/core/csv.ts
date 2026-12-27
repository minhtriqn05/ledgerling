// Makes text safe to put in one CSV cell.
// 1) A text that starts with = + - @ (or a tab / carriage return) would be run as a formula by Excel or
//    Google Sheets (CSV injection), so a ' is put in front of it. The ' makes the spreadsheet read it as text.
//    A number is not text: -200000 (savings taken back) stays a number, so the spreadsheet can add it up.
// 2) A cell with a comma, a double quote or a line break goes inside double quotes, and each " becomes "".
const FORMULA_START_REGEX = /^[=+\-@\t\r]/;
const NEEDS_QUOTES_REGEX = /[",\r\n]/;

type Cell = string | number | null | undefined;

function csvCell(value: Cell): string {
  let text = String(value ?? "");
  if (typeof value !== "number" && FORMULA_START_REGEX.test(text)) text = `'${text}`;
  if (NEEDS_QUOTES_REGEX.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

// The BOM tells Excel the file is UTF-8, so accents (like "ăn") are not shown as garbage.
const BOM = "\uFEFF";

// Lines end with CRLF, like RFC 4180 asks
const lineOf = (row: readonly Cell[]) => `${row.map(csvCell).join(",")}\r\n`;
const LINES_AT_ONCE = 500;

// The text of a CSV file, piece by piece
export async function* writeCsv(header: readonly string[], rows: AsyncIterable<readonly Cell[]>) {
  let text = BOM + lineOf(header);
  let lines = 1;
  for await (const row of rows) {
    text += lineOf(row);
    lines += 1;
    if (lines % LINES_AT_ONCE !== 0) continue;
    yield text;
    text = "";
  }
  yield text;
}
