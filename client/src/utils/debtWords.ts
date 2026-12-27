// Whether a note is about money that is lent or borrowed. Then it belongs on the Debts page: as an expense it would count as spent.
const WORDS = [
  ['vay', 'mượn', 'nợ'],
  ['lend', 'lent', 'borrow', 'borrowed', 'owe', 'owes', 'loan', 'debt'],
  ['prêté', 'emprunté', 'dette'],
  ['geliehen', 'verliehen', 'schulde', 'schuldet', 'schulden'],
  ['prestado', 'presté', 'prestó', 'debe', 'deuda'],
].flat();
// Written without spaces between the words
const PARTS = ['借', '欠', '貸', '빌려', '빌린', '빚'];

export function isAboutDebt(note: string) {
  const words = note.toLowerCase().split(/[^\p{L}]+/u);
  return WORDS.some((word) => words.includes(word)) || PARTS.some((part) => note.includes(part));
}
