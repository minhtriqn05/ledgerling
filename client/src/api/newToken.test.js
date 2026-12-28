import { beforeEach, describe, expect, it } from 'vitest';
import { takeNewToken } from './newToken.ts';

const answer = (token) => new window.Headers(token ? { 'X-New-Token': token } : {});

beforeEach(() => localStorage.setItem('token', 'old'));

describe('takeNewToken', () => {
  it('puts the new token in the place of the one that was sent', () => {
    takeNewToken(answer('new'), 'old');
    expect(localStorage.getItem('token')).toBe('new');
  });

  it('changes nothing without a new token', () => {
    takeNewToken(answer(), 'old');
    expect(localStorage.getItem('token')).toBe('old');
  });

  it('does not bring back somebody who has logged out, or logged in as somebody else, in the meantime', () => {
    localStorage.removeItem('token');
    takeNewToken(answer('new'), 'old');
    expect(localStorage.getItem('token')).toBeNull();

    localStorage.setItem('token', 'other');
    takeNewToken(answer('new'), 'old');
    expect(localStorage.getItem('token')).toBe('other');
  });
});
