import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findRate, timesSlower } from '../perf/slower.mjs';

test('a browser that keeps its word gets the asked number', async () => {
  assert.deepEqual(await findRate(4, async (rate) => rate), { rate: 4, real: 4 });
});

test('a brake that is too strong is set lower until the page really is about four times slower', async () => {
  const { rate, real } = await findRate(4, async (asked) => asked ** 2);
  assert.ok(Math.abs(real - 4) <= 0.6, `${real} times slower`);
  assert.ok(Math.abs(rate - 2) < 0.2, `asked for ${rate}`);
});

test('a brake that is too weak is not made stronger than asked', async () => {
  assert.deepEqual(await findRate(4, async (rate) => rate / 2), { rate: 4, real: 2 });
});

test('arithmetic and layout count the same', () => {
  assert.equal(timesSlower({ arithmetic: 10, layout: 10 }, { arithmetic: 20, layout: 80 }), 4);
});
