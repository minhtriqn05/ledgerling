import { afterEach, describe, expect, it, vi } from 'vitest';
import * as serverKinds from '../../../server/src/modules/debts/debtKinds.ts';
import { DEFAULT_CATEGORIES } from '../../../server/src/modules/categories/defaultCategories.ts';
import { LANGUAGES } from '../i18n/languages.js';
import {
  DEBT_KIND_OF_PAYMENT,
  DEBT_KINDS,
  INTEREST_CATEGORY_NAMES,
  PAYMENT_KIND_OF_DEBT,
  PAYMENT_KIND_OF_TYPE,
  daysToDue,
  debtTotals,
  paidShare,
} from './debts.js';

// A debt as GET /api/debts answers it: the server works out what is left and the status from what was paid
function makeDebt(kind, principal, paid = 0, overrides = {}) {
  const remaining = principal - paid;
  return {
    _id: `${kind}-${principal}`,
    kind,
    person: 'Anh Nam',
    dueDate: null,
    principal,
    paid,
    remaining,
    status: remaining > 0 ? 'open' : 'settled',
    ...overrides,
  };
}

const borrowed = makeDebt('borrow', 5000000, 2000000);
const borrowedToday = makeDebt('borrow', 1000000);
const lent = makeDebt('lend', 900000, 300000);
const paidBack = makeDebt('borrow', 800000, 800000);
const collected = makeDebt('lend', 400000, 400000);
const all = [borrowed, borrowedToday, lent, paidBack, collected];

describe('debtTotals', () => {
  it('adds up what is left, not what was borrowed: to pay back on one side, to collect on the other', () => {
    expect(debtTotals(all)).toEqual({ payable: 4000000, receivable: 600000 });
  });

  it('keeps the two sides apart: money lent never makes the amount to pay smaller', () => {
    expect(debtTotals([lent])).toEqual({ payable: 0, receivable: 600000 });
    expect(debtTotals([borrowed])).toEqual({ payable: 3000000, receivable: 0 });
  });

  it('is 0 on both sides without debts, and once every debt is settled', () => {
    expect(debtTotals([])).toEqual({ payable: 0, receivable: 0 });
    expect(debtTotals([paidBack, collected])).toEqual({ payable: 0, receivable: 0 });
  });
});

describe('paidShare', () => {
  it.each([
    [0, 3000000, 0],
    [1000000, 3000000, 33],
    [1500000, 3000000, 50],
    [2000000, 3000000, 66],
    [995000, 1000000, 99], // not 100 while something is left
    [3000000, 3000000, 100],
  ])('%i paid back of %i gives a share of %i, a whole number rounded down', (paid, principal, share) => {
    expect(paidShare({ paid, principal })).toBe(share);
  });

  it('is 0 for a debt without an amount, instead of dividing by 0', () => {
    expect(paidShare({ paid: 0, principal: 0 })).toBe(0);
  });

  it('never goes above 100, so the bar stays inside its track', () => {
    expect(paidShare({ paid: 1500000, principal: 1000000 })).toBe(100);
  });
});

describe('daysToDue', () => {
  // A due date as the API returns it: noon Vietnam time of the day
  const dueOn = (day, paid = 0) => makeDebt('borrow', 1000000, paid, { dueDate: `${day}T05:00:00.000Z` });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the days that are left, across the end of a year too', () => {
    expect(daysToDue(dueOn('2026-11-09'), '2026-10-30')).toBe(10);
    expect(daysToDue(dueOn('2027-01-02'), '2026-12-30')).toBe(3);
  });

  it('is 0 on the due date and negative once it has passed', () => {
    expect(daysToDue(dueOn('2026-10-30'), '2026-10-30')).toBe(0);
    expect(daysToDue(dueOn('2026-10-25'), '2026-10-30')).toBe(-5);
  });

  it('is null for a debt without a due date', () => {
    expect(daysToDue(makeDebt('lend', 1000000), '2026-10-30')).toBeNull();
  });

  it('is null once the debt is settled, so a debt paid back in time is never late', () => {
    expect(daysToDue(dueOn('2026-10-25', 1000000), '2026-10-30')).toBeNull();
    expect(daysToDue(dueOn('2026-11-09', 1000000), '2026-10-30')).toBeNull();
  });

  it('starts from today in Vietnam when no day is given', () => {
    // 18:00 UTC on the 29th is already 01:00 on the 30th in Vietnam
    vi.useFakeTimers({ now: new Date('2026-10-29T18:00:00Z'), toFake: ['Date'] });
    expect(daysToDue(dueOn('2026-10-30'))).toBe(0);
    expect(daysToDue(dueOn('2026-10-29'))).toBe(-1);
  });
});

// The server has the same rules (server/src/modules/debts/debtKinds.ts) and refuses a payment of the wrong kind
describe('the kinds of a debt', () => {
  it('are the four of the server, and each payment pays back the same kind of debt there', () => {
    expect([...DEBT_KINDS].sort()).toEqual([...serverKinds.DEBT_KINDS].sort());
    expect(PAYMENT_KIND_OF_DEBT).toEqual(serverKinds.PAYMENT_KIND_OF);
    const backwards = Object.fromEntries(Object.entries(serverKinds.PAYMENT_KIND_OF).map(([debt, payment]) => [payment, debt]));
    expect(DEBT_KIND_OF_PAYMENT).toEqual(backwards);
  });

  it('put Trả nợ in the expenses (money goes out) and Thu nợ in the income (money comes in)', () => {
    expect(serverKinds.MONEY_IN_KINDS).not.toContain(PAYMENT_KIND_OF_TYPE.expense);
    expect(serverKinds.MONEY_IN_KINDS).toContain(PAYMENT_KIND_OF_TYPE.income);
    expect(PAYMENT_KIND_OF_TYPE).toEqual({ expense: 'repay', income: 'collect' });
  });
});

// The payment dialog finds the category of the interest by its default name (server/src/modules/categories/defaultCategories.ts)
describe('INTEREST_CATEGORY_NAMES', () => {
  const defaultCategory = (key) => DEFAULT_CATEGORIES.find((category) => category.key === key);
  const bank = defaultCategory('bank');
  const interest = defaultCategory('interest');

  it.each(LANGUAGES.map(({ name, code }) => [name, code]))('knows both categories of an account made in %s', (_name, code) => {
    expect(INTEREST_CATEGORY_NAMES[bank.type]).toContain(bank.names[code]);
    expect(INTEREST_CATEGORY_NAMES[interest.type]).toContain(interest.names[code]);
  });

  it('has no name that is not a default name', () => {
    expect(new Set(INTEREST_CATEGORY_NAMES.expense)).toEqual(new Set(Object.values(bank.names)));
    expect(new Set(INTEREST_CATEGORY_NAMES.income)).toEqual(new Set(Object.values(interest.names)));
  });
});
