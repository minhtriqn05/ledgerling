// Characters that mean something in a regular expression get a backslash, so a search for "a.b" or "(" finds that text and
// nothing else (the transaction search and the admin user search)
export const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const COMBINING = "\u0300-\u036f";
const MARKS = new RegExp(`[${COMBINING}]`, "g");

// "Cà Phê" -> "ca phe"
export const plainText = (text: string) => text.toLowerCase().replaceAll("đ", "d").normalize("NFD").replace(MARKS, "");

// Every letter from à to ỹ under the letter it is written on
const LETTERS = [[0xe0, 0x17f], [0x1a0, 0x1b0], [0x1ea0, 0x1ef9]]
  .flatMap(([from, to]) => Array.from({ length: to! - from! + 1 }, (_, index) => String.fromCharCode(from! + index)))
  .reduce((letters, letter) => letters.set(plainText(letter), (letters.get(plainText(letter)) ?? "") + letter), new Map<string, string>());

// A pattern that finds a text however its accents were typed: "ca phe" finds "Cà phê". Without regard to upper and lower case it needs
// the option "i".
export const looseRegex = (text: string) =>
  [...plainText(text)].map((letter) => (LETTERS.has(letter) ? `[${letter}${LETTERS.get(letter)}][${COMBINING}]*` : escapeRegex(letter))).join("");
