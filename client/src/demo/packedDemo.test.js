import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { queryClient } from '../data/queryClient.ts';
import { dailyOf, recentOf, summaryOf } from '../data/queries.ts';
import { loadPackedDemo, movedTo, showPackedDemo } from './packedDemo.ts';

const FOLDER = join(import.meta.dirname, '../../public/demo');
const fileOf = (day) => readFileSync(join(FOLDER, `${day}.json`), 'utf8');

beforeEach(() => vi.useFakeTimers({ now: new Date('2027-02-28T05:00:00.000Z'), toFake: ['Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the packed demo', () => {
  it('has a file for every day of a month, none of them large', () => {
    const files = readdirSync(FOLDER);
    expect(files).toHaveLength(31);
    for (const file of files) expect(fileOf(file.slice(0, 2)).length, file).toBeLessThan(60 * 1024);
  });

  it('moves every month so that the last one is this month, and no day falls out of its month', () => {
    const { dashboard, month } = movedTo('2027-02', fileOf('28'));
    expect(month).toBe('2027-02');
    expect(dashboard.summary.month).toBe('2027-02');
    expect(dashboard.summary.byMonth.at(-1).month).toBe('2027-02');
    expect(dashboard.daily.days.map(({ date }) => date)).toEqual(Array.from({ length: 28 }, (_, i) => `2027-02-${String(i + 1).padStart(2, '0')}`));
    dashboard.recent.forEach(({ date }) => expect(date).toMatch(/^2027-02-\d\dT/));
    for (const [, day] of JSON.stringify(dashboard).matchAll(/"(\d{4}-\d\d-\d\d)["T]/g)) expect(new Date(`${day}T00:00:00Z`).toISOString()).toContain(day);
  });

  it('is what the seed makes of a day: something was spent today, and the days add up to the month', () => {
    const { dashboard } = movedTo('2027-02', fileOf('28'));
    const { days } = dashboard.daily;
    expect(days.at(-1).actual).toBeGreaterThan(0);
    expect(days.reduce((sum, { actual }) => sum + actual, 0)).toBe(dashboard.summary.actualExpense);
  });

  it('fills the answers of the Dashboard, and all of them count as old', async () => {
    vi.stubGlobal('fetch', vi.fn(async (address) => new Response(fileOf(/(\d\d)\.json$/.exec(address)[1]))));
    const demo = await loadPackedDemo();
    expect(fetch).toHaveBeenCalledExactlyOnceWith('/demo/28.json');
    showPackedDemo(demo);
    for (const { key } of [summaryOf('2027-02'), dailyOf('2027-02'), recentOf('2027-02')]) {
      expect(queryClient.getQueryData(key), key.join()).toBeTruthy();
      expect(queryClient.getQueryState(key).dataUpdatedAt).toBe(1);
    }
  });

  it('is not there when the file cannot be read: a host that answers every address with the app', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html>')));
    expect(await loadPackedDemo()).toBeNull();
  });
});
