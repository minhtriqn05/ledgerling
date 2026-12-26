import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { within } from './within.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('gives the result, or nothing once the time is up', async () => {
  expect(await within(500, Promise.resolve('here'))).toBe('here');

  const late = within(500, new Promise(() => {}));
  vi.advanceTimersByTime(500);
  expect(await late).toBeUndefined();
});
