// Works out what is typed in an amount field: "45k+30k", "350k/3", "(120k + 35.000) * 2".
// It reads the line itself, piece by piece: what someone types is never run as code.
import { MAX_AMOUNT } from './validators.ts';

const MULTIPLIERS: Record<string, number> = { k: 1e3, tr: 1e6, m: 1e6 };
const PIECE = /\s*(?:(\d+(?:[.,]\d+)*)\s*(k|tr|m)?(?!\d|(?!x)\p{L})|([-−+*/x×÷:()]))/iuy;
const SAME_SIGN: Record<string, string> = { x: '*', '×': '*', '÷': '/', ':': '/', '−': '-' };

type Piece = number | string;

// 35.000 and 1,500,000 are grouped thousands, as in the rest of the app. Any other single mark is a decimal one: 1,2tr, 1.5
function numberOf(digits: string, suffix = '') {
  const parts = digits.split(/[.,]/);
  const multiplier = MULTIPLIERS[suffix.toLowerCase()] ?? 1;
  const grouped = /^[1-9]\d{0,2}$/.test(parts[0]!) && parts.slice(1).every((part) => part.length === 3);
  if (parts.length === 1 || (grouped && multiplier <= 1e3)) return Number(parts.join('')) * multiplier;
  return parts.length === 2 ? Number(parts.join('.')) * multiplier : NaN;
}

function piecesOf(text: string): Piece[] | null {
  const pieces: Piece[] = [];
  PIECE.lastIndex = 0;
  while (PIECE.lastIndex < text.length) {
    const match = PIECE.exec(text);
    if (!match) return null;
    const [, digits, suffix, sign] = match;
    pieces.push(digits ? numberOf(digits, suffix) : (SAME_SIGN[sign!.toLowerCase()] ?? sign!));
  }
  return pieces;
}

// sum = product (+|- product)*, product = value (*|/ value)*, value = number | "(" sum ")"
// A piece that does not fit gives NaN, and NaN stays NaN through every step after it.
function workOut(pieces: Piece[]) {
  let at = 0;

  function value(): number {
    const piece = pieces[at];
    at += 1;
    if (typeof piece === 'number') return piece;
    if (piece !== '(') return NaN;
    const inside = sum();
    const closed = pieces[at] === ')';
    at += 1;
    return closed ? inside : NaN;
  }

  function product() {
    let result = value();
    while (pieces[at] === '*' || pieces[at] === '/') {
      const divide = pieces[at] === '/';
      at += 1;
      const next = value();
      result = divide ? result / next : result * next;
    }
    return result;
  }

  function sum() {
    let result = product();
    while (pieces[at] === '+' || pieces[at] === '-') {
      const less = pieces[at] === '-';
      at += 1;
      const next = product();
      result = less ? result - next : result + next;
    }
    return result;
  }

  const result = sum();
  return at === pieces.length ? result : NaN;
}

// The amount in whole dong, or null when the line is not a sum yet ("45k+"), or gives nothing the app can save.
export function amountOf(text: string) {
  // French groups the thousands with a space: 185 000
  const pieces = piecesOf(text.trim().replace(/(?<=\d)\s(?=\d{3}(?!\d))/g, ''));
  if (!pieces?.length) return null;
  const amount = Math.round(workOut(pieces));
  return amount > 0 && amount <= MAX_AMOUNT ? amount : null;
}

// Is there something to work out? "35000" is already the answer, "35k" and "30+5" are not.
export function needsMath(text: string) {
  return /[\d)]\s*(?:k|tr|m|[-−+*/x×÷:])/i.test(text);
}
