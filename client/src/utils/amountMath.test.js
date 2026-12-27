import { describe, expect, it } from 'vitest';
import { amountOf, needsMath } from './amountMath.ts';

describe('amountOf', () => {
  it.each([
    ['45k+30k', 75_000],
    ['350k/3', 116_667],
    ['120k*2', 240_000],
    ['350000/3', 116_667],
    ['35k', 35_000],
    ['35.000', 35_000],
    ['1,500,000', 1_500_000],
    ['1,2tr', 1_200_000],
    ['1.250tr', 1_250_000],
    ['2.350k', 2_350_000],
    ['100k - 15k - 5k', 80_000],
    ['10k + 5k * 2', 20_000],
    ['(10k + 5k) x 2', 30_000],
    ['100k ÷ 4', 25_000],
    ['100k * 1.5', 150_000],
    ['1 M', 1_000_000],
    ['185\u202f000 + 15k', 200_000],
    ['50k − 20k', 30_000],
    ['45kx2', 90_000],
    ['2x35000', 70_000],
  ])('%s is %i', (text, amount) => {
    expect(amountOf(text)).toBe(amount);
  });

  it.each(['', '   ', '45k+', '+', '*3', '(45k', '45k)', '5 5', '45k+abc', '35kg', '10k/0', '0', '10k-20k', '1.2.3', '999999tr*9'])(
    '"%s" is no amount',
    (text) => {
      expect(amountOf(text)).toBeNull();
    },
  );

  it('never runs what is typed', () => {
    expect(amountOf('alert(1)')).toBeNull();
    expect(amountOf('constructor')).toBeNull();
  });
});

describe('needsMath', () => {
  it('is only true when there is something to work out', () => {
    expect(needsMath('35000')).toBe(false);
    expect(needsMath('35.000')).toBe(false);
    expect(needsMath('35k')).toBe(true);
    expect(needsMath('30000+5000')).toBe(true);
  });
});
