import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '../../api/wake.js';
import vercel from '../../vercel.json';

describe('the function that wakes the server up (api/wake.js)', () => {
  beforeEach(() => vi.stubEnv('VITE_API_URL', 'https://api.example.com/api'));
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('asks the health check of the API and says nothing', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    vi.stubGlobal('fetch', fetch);
    const answer = await GET();
    expect(fetch.mock.calls.map(([address]) => address)).toEqual(['https://api.example.com/api/health']);
    expect(answer.status).toBe(204);
    expect(await answer.text()).toBe('');
  });

  it('is content with a server that does not answer in time', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('Too late', 'TimeoutError')));
    expect((await GET()).status).toBe(204);
  });

  it('is called at 7:00, 19:00, 20:00 and 21:00 in Vietnam, each once a day', () => {
    expect(vercel.crons.every(({ path }) => path === '/api/wake')).toBe(true);
    const hours = vercel.crons.map(({ schedule }) => /^0 (\d+) \* \* \*$/.exec(schedule)[1]).map((hour) => (Number(hour) + 7) % 24);
    expect(hours).toEqual([7, 19, 20, 21]);
  });
});
