import { describe, expect, it } from 'vitest';
import { passwordChangeProblems } from './passwordChange.ts';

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
