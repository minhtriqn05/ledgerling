// Makes text safe to put in one CSV cell.
// 1) A text that starts with = + - @ (or a tab / carriage return) would be run as a formula by Excel or
//    Google Sheets (CSV injection), so a ' is put in front of it. The ' makes the spreadsheet read it as text.
//    A number is not text: -200000 (savings taken back) stays a number, so the spreadsheet can add it up.
// 2) A cell with a comma, a double quote or a line break goes inside double quotes, and each " becomes "".
const FORMULA_START_REGEX = /^[=+\-@\t\r]/;
const NEEDS_QUOTES_REGEX = /[",\r\n]/;

export function csvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value !== "number" && FORMULA_START_REGEX.test(text)) text = `'${text}`;
  if (NEEDS_QUOTES_REGEX.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

// The BOM tells Excel the file is UTF-8, so accents (like "ăn") are not shown as garbage.
const BOM = "\uFEFF";

// header: array of column names, rows: array of arrays. Lines end with CRLF, like RFC 4180 asks.
export function buildCsv(header, rows) {
  const lines = [header, ...rows].map((row) => row.map(csvCell).join(","));
  return BOM + lines.join("\r\n") + "\r\n";
}
