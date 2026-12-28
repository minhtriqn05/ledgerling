import { afterEach, describe, expect, it } from 'vitest';
import i18n from '../i18n/index.ts';
import { amountTone, formatTransactionAmount, isDebtOpening, isDebtTransaction, isSavingLine } from './transactionKinds.ts';
import { categoryName, transactionTitle } from './transactionNames.ts';
import { moneyDirection } from './moneyDirection.ts';

// formatVnd puts a non-breaking space (U+00A0) before ₫
const NBSP = String.fromCharCode(0xa0);

// A debt transaction as the API returns it: debtKind says what it does, `debt` which debt it belongs to
const debtTransaction = (debtKind, category, kind) => ({
  type: 'debt',
  debtKind,
  amount: 2000000,
  note: '',
  category: { name: category },
  debt: { _id: 'd1', person: 'Anh Nam', kind },
});

// Money set aside for a goal. Its hidden category is named in the language the account was made in.
const saving = {
  type: 'expense',
  amount: 500000,
  note: '',
  category: { name: 'Tiết kiệm' },
  goal: { _id: 'g1', name: 'Macbook', color: '#4A9FE3' },
};

// One transaction of every kind, all without a note
const KINDS = {
  income: { type: 'income', amount: 15000000, note: '', category: { name: 'Salary' } },
  expense: { type: 'expense', amount: 45000, note: '', category: { name: 'Food' } },
  borrow: debtTransaction('borrow', 'Borrow', 'borrow'),
  lend: debtTransaction('lend', 'Lend', 'lend'),
  repay: debtTransaction('repay', 'Repay debt', 'borrow'),
  collect: debtTransaction('collect', 'Collect debt', 'lend'),
  saving,
  // The same goal gave money back: the API sends a negative amount
  savingBack: { ...saving, amount: -200000 },
};

// The kinds for which the check is true
const kindsWhere = (check) => Object.keys(KINDS).filter((kind) => check(KINDS[kind]));

describe('the kind of a transaction', () => {
  it('a debt transaction is any of the four debt kinds, and nothing else', () => {
    expect(kindsWhere(isDebtTransaction)).toEqual(['borrow', 'lend', 'repay', 'collect']);
  });

  it('only borrowing and lending open a debt, the payments do not', () => {
    expect(kindsWhere(isDebtOpening)).toEqual(['borrow', 'lend']);
  });

  it('a savings line is an expense with a goal, also when money was taken back', () => {
    expect(kindsWhere(isSavingLine)).toEqual(['saving', 'savingBack']);
  });
});

describe('moneyDirection', () => {
  it('money comes in with an income, money borrowed, a collected debt and savings that were taken back', () => {
    expect(kindsWhere((transaction) => moneyDirection(transaction) === 'in')).toEqual(['income', 'borrow', 'collect', 'savingBack']);
  });

  it('money goes out with an expense, money lent, a debt paid back and money set aside', () => {
    expect(kindsWhere((transaction) => moneyDirection(transaction) === 'out')).toEqual(['expense', 'lend', 'repay', 'saving']);
  });
});

describe('amountTone', () => {
  it('colors money that comes in like an income and money that goes out like an expense, whatever the type', () => {
    expect(kindsWhere((transaction) => amountTone(transaction) === 'income')).toEqual(['income', 'borrow', 'collect', 'savingBack']);
    expect(kindsWhere((transaction) => amountTone(transaction) === 'expense')).toEqual(['expense', 'lend', 'repay', 'saving']);
  });
});

describe('formatTransactionAmount', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it.each([
    ['income', `+15,000,000${NBSP}₫`],
    ['expense', `−45,000${NBSP}₫`],
    ['borrow', `+2,000,000${NBSP}₫`],
    ['lend', `−2,000,000${NBSP}₫`],
    ['repay', `−2,000,000${NBSP}₫`],
    ['collect', `+2,000,000${NBSP}₫`],
    ['saving', `−500,000${NBSP}₫`],
    // One sign only, although the amount itself is negative
    ['savingBack', `+200,000${NBSP}₫`],
  ])('%s: the sign follows the money', (kind, text) => {
    expect(formatTransactionAmount(KINDS[kind])).toBe(text);
  });

  it('does not write an imported amount in another currency as VND', () => {
    expect(formatTransactionAmount({ ...KINDS.expense, amount: 10, currency: 'USD' })).toBe(`−10${NBSP}USD`);
    expect(formatTransactionAmount({ ...KINDS.income, amount: 1250, currency: 'EUR' })).toBe(`+1,250${NBSP}EUR`);
    expect(formatTransactionAmount({ ...KINDS.expense, currency: 'VND' })).toBe(`−45,000${NBSP}₫`);
  });

  it('writes the amount the way of the language', async () => {
    await i18n.changeLanguage('vi');
    expect(formatTransactionAmount(KINDS.collect)).toBe('+2.000.000đ');
    expect(formatTransactionAmount(KINDS.saving)).toBe('−500.000đ');
    expect(formatTransactionAmount(KINDS.savingBack)).toBe('+200.000đ');
  });
});

describe('categoryName', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it('is the name of the category, a debt category included', () => {
    expect(categoryName(i18n.t, KINDS.income)).toBe('Salary');
    expect(categoryName(i18n.t, KINDS.expense)).toBe('Food');
    expect(categoryName(i18n.t, KINDS.repay)).toBe('Repay debt');
  });

  it('is the Savings label for a savings line, whatever its hidden category is called', () => {
    expect(categoryName(i18n.t, KINDS.saving)).toBe('Savings');
    expect(categoryName(i18n.t, KINDS.savingBack)).toBe('Savings');
  });

  it('follows the language on screen for a savings line, and keeps the names the user gave', async () => {
    const madeInEnglish = { ...KINDS.saving, category: { name: 'Savings' } };
    await i18n.changeLanguage('vi');
    expect(categoryName(i18n.t, madeInEnglish)).toBe('Tiết kiệm');
    expect(categoryName(i18n.t, KINDS.expense)).toBe('Food');
    await i18n.changeLanguage('de');
    expect(categoryName(i18n.t, madeInEnglish)).toBe('Sparen');
  });
});

describe('transactionTitle', () => {
  afterEach(() => i18n.changeLanguage('en'));

  it.each(Object.keys(KINDS))('%s: the note comes first', (kind) => {
    expect(transactionTitle(i18n.t, { ...KINDS[kind], note: 'For the new laptop' })).toBe('For the new laptop');
  });

  it('is the category for an income or an expense without a note', () => {
    expect(transactionTitle(i18n.t, KINDS.income)).toBe('Salary');
    expect(transactionTitle(i18n.t, KINDS.expense)).toBe('Food');
  });

  it('says who a debt without a note is with', () => {
    expect(transactionTitle(i18n.t, KINDS.borrow)).toBe('Borrow · Anh Nam');
    expect(transactionTitle(i18n.t, KINDS.lend)).toBe('Lend · Anh Nam');
    expect(transactionTitle(i18n.t, KINDS.repay)).toBe('Repay debt · Anh Nam');
    expect(transactionTitle(i18n.t, KINDS.collect)).toBe('Collect debt · Anh Nam');
  });

  it('is only the category when the answer does not say whose debt it is', () => {
    expect(transactionTitle(i18n.t, { ...KINDS.repay, debt: undefined })).toBe('Repay debt');
  });

  it('is the Savings label for a savings line without a note, in the language on screen', async () => {
    expect(transactionTitle(i18n.t, KINDS.saving)).toBe('Savings');
    await i18n.changeLanguage('fr');
    expect(transactionTitle(i18n.t, KINDS.saving)).toBe('Épargne');
    expect(transactionTitle(i18n.t, KINDS.savingBack)).toBe('Épargne');
  });
});
