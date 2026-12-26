import { describe, expect, it } from 'vitest';
import { MAX_AMOUNT, isValidEmail, isWholeAmount, passwordChangeProblems } from './validators.js';

describe('isValidEmail', () => {
  it('accepts an address and ignores spaces around it', () => {
    expect(isValidEmail(' tri@example.com ')).toBe(true);
    expect(isValidEmail('tri@example')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });
});

describe('passwordChangeProblems', () => {
  const ok = { current: 'secret123', next: 'a-better-one', confirm: 'a-better-one' };
  const nothing = { current: '', next: '', confirm: '' };

  it('finds nothing in a good form', () => {
    expect(passwordChangeProblems(ok)).toEqual(nothing);
    expect(passwordChangeProblems({ ...ok, next: '12345678', confirm: '12345678' })).toEqual(nothing);
  });

  it('asks for the current password', () => {
    expect(passwordChangeProblems({ ...ok, current: '' })).toEqual({ ...nothing, current: 'settings.password.enterCurrent' });
  });

  it('wants at least 8 characters, and at most 72', () => {
    const next = (password) => passwordChangeProblems({ ...ok, next: password, confirm: password });
    expect(next('1234567')).toEqual({ ...nothing, next: 'settings.password.tooShort' });
    expect(next('x'.repeat(73))).toEqual({ ...nothing, next: 'errors.PASSWORD_TOO_LONG' });
  });

  it('refuses the same password as before', () => {
    const same = { current: 'secret123', next: 'secret123', confirm: 'secret123' };
    expect(passwordChangeProblems(same)).toEqual({ ...nothing, next: 'errors.PASSWORD_UNCHANGED' });
  });

  it('wants the two new passwords to be the same', () => {
    expect(passwordChangeProblems({ ...ok, confirm: 'a-better-on' })).toEqual({ ...nothing, confirm: 'settings.password.mismatch' });
  });

  it('says everything that is wrong with an empty form', () => {
    expect(passwordChangeProblems({ current: '', next: '', confirm: '' })).toEqual({
      current: 'settings.password.enterCurrent', next: 'settings.password.tooShort', confirm: '',
    });
  });
});

describe('isWholeAmount', () => {
  it('accepts whole VND from 1 to the 12-digit maximum', () => {
    expect(isWholeAmount(1)).toBe(true);
    expect(isWholeAmount(35000)).toBe(true);
    expect(isWholeAmount(MAX_AMOUNT)).toBe(true);
  });

  it('refuses 0, negative amounts, decimals, too many digits and anything that is not a number', () => {
    for (const value of [0, -5, 35000.5, MAX_AMOUNT + 1, Number.NaN, Infinity, '35000', null]) {
      expect(isWholeAmount(value)).toBe(false);
    }
  });
});
