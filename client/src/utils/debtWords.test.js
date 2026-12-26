import { expect, it } from 'vitest';
import { isAboutDebt } from './debtWords.ts';

it.each(['cho Nam vay', 'Trả nợ An', 'lent to Ben', 'Geld geliehen', '借给小王', '친구에게 빌려줌'])('"%s" is about a debt', (note) => {
  expect(isAboutDebt(note)).toBe(true);
});

it.each(['cơm trưa', 'váy mới', 'blend coffee', ''])('"%s" is not', (note) => {
  expect(isAboutDebt(note)).toBe(false);
});
