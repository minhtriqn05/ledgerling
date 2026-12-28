import { beforeEach, describe, expect, it, vi } from 'vitest';
import api from './client.ts';
import { askTogether } from './together.ts';

vi.mock('./client.ts', () => ({ default: { get: vi.fn() } }));

const MONTH = { month: '2026-12' };
const summary = (params = MONTH) => askTogether('summary', '/stats/summary', params);
const budgets = (params = MONTH) => askTogether('budgets', '/budgets', params);
const wallets = () => askTogether('wallets', '/wallets');
const categories = () => askTogether('categories', '/categories');

// The API answers every address with its own name, and the two common ones with all their parts
beforeEach(() => {
  api.get.mockReset();
  api.get.mockImplementation(async (url) => {
    const parts = { summary: 'summary', budgets: 'budgets', wallets: 'wallets', categories: 'categories' };
    return { data: { data: ['/dashboard', '/lookups'].includes(url) ? parts : `alone ${url}` } };
  });
});

const asked = () => api.get.mock.calls;

describe('askTogether', () => {
  it('uses the own route of a part that is asked for alone', async () => {
    expect(await summary()).toBe('alone /stats/summary');
    expect(await wallets()).toBe('alone /wallets');
    expect(asked()).toEqual([['/stats/summary', { params: MONTH }], ['/wallets']]);
  });

  it('asks for the numbers of a month in one request, together with the money that has no month', async () => {
    expect(await Promise.all([summary(), wallets(), budgets()])).toEqual(['summary', 'wallets', 'budgets']);
    expect(asked()).toEqual([['/dashboard', { params: MONTH }]]);
  });

  it('asks for the lists of a form in one request', async () => {
    expect(await Promise.all([categories(), wallets()])).toEqual(['categories', 'wallets']);
    expect(asked()).toEqual([['/lookups', { params: { lists: 'categories,wallets' } }]]);
  });

  it('asks for the numbers of a month and the lists of the page beside them in one request', async () => {
    expect(await Promise.all([summary(), categories(), wallets()])).toEqual(['summary', 'categories', 'wallets']);
    expect(asked()).toEqual([['/lookups', { params: { lists: 'summary,categories,wallets', ...MONTH } }]]);
  });

  it('keeps another month, and a list alone next to the numbers of a month, out of the common request', async () => {
    const answers = await Promise.all([summary(), budgets(), budgets({ month: '2026-11' }), categories()]);
    expect(answers).toEqual(['summary', 'budgets', 'alone /budgets', 'alone /categories']);
    expect(asked().map(([url]) => url)).toEqual(['/dashboard', '/budgets', '/categories']);
  });

  it('asks again for what is asked for a moment later', async () => {
    await Promise.all([categories(), wallets()]);
    await wallets();
    expect(asked().map(([url]) => url)).toEqual(['/lookups', '/wallets']);
  });

  it.each([['does not have the route', 404], ['does not know a part', 400]])('asks an API that is older than the app and %s for each part on its own', async (_, status) => {
    api.get.mockRejectedValueOnce({ response: { status } });
    expect(await Promise.all([categories(), wallets()])).toEqual(['alone /categories', 'alone /wallets']);
  });

  it('gives an error to everybody who asked', async () => {
    const error = { response: { status: 500 } };
    api.get.mockRejectedValue(error);
    expect(await Promise.allSettled([summary(), budgets()])).toEqual([
      { status: 'rejected', reason: error },
      { status: 'rejected', reason: error },
    ]);
    expect(asked()).toHaveLength(1);
    await expect(wallets()).rejects.toBe(error);
  });
});
