import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isLanguage } from '../../../server/src/core/languages.ts';
import i18n from '../i18n/index.js';
import { LANGUAGES } from '../i18n/languages.js';
import { didAnswer, getActiveRequests } from '../utils/requestTracker.js';
import { SESSION_EXPIRED_EVENT } from '../utils/sessionEvents.js';
import { forgetEtags } from './unchanged.js';
import { seenVersion } from './versions.js';
import api, { DATA_CHANGED_EVENT, getErrorMessage, RequestError, setSocketId, translateApiError } from './client.js';

const ADDRESS = 'http://api.test/api';
const answer = (status, body = '{"success":true}', headers = {}) => new Response(body, { status, headers });
// What the last request looked like
const sent = () => {
  const [address, options] = fetch.mock.lastCall;
  return { address, ...options };
};

// Everything sent on `window` under this name while the test runs
function listenTo(event) {
  const heard = vi.fn();
  window.addEventListener(event, heard);
  return { heard, stop: () => window.removeEventListener(event, heard) };
}

beforeEach(() => {
  vi.stubEnv('VITE_API_URL', ADDRESS);
  vi.stubGlobal('fetch', vi.fn(async () => answer(200)));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
  setSocketId(null);
  forgetEtags();
  await i18n.changeLanguage('en');
});

describe('a request', () => {
  it('goes to the API with the token, the body as JSON, and the filters that are set', async () => {
    localStorage.setItem('token', 'mine');
    await api.post('/budgets', { amount: 5 });
    expect(sent()).toMatchObject({ address: `${ADDRESS}/budgets`, method: 'POST', body: '{"amount":5}' });
    expect(sent().headers).toMatchObject({ Authorization: 'Bearer mine', 'Content-Type': 'application/json' });

    await api.get('/transactions', { params: { month: '2026-10', q: 'cà phê', walletId: undefined } });
    expect(sent()).toMatchObject({ address: `${ADDRESS}/transactions?month=2026-10&q=c%C3%A0+ph%C3%AA`, method: 'GET', body: undefined });
    expect(sent().headers).not.toHaveProperty('Content-Type');
  });

  it('sends no token before the login, and a body with a delete only when there is one', async () => {
    await api.delete('/budgets/b1');
    expect(sent()).toMatchObject({ method: 'DELETE', body: undefined });
    expect(sent().headers).not.toHaveProperty('Authorization');

    await api.delete('/users/me', { data: { password: 'secret123' } });
    expect(sent().body).toBe('{"password":"secret123"}');
  });

  it('gives the answer and its headers back, or the file', async () => {
    fetch.mockResolvedValueOnce(answer(200, '{"data":[1]}', { 'Content-Disposition': 'attachment' }));
    expect(await api.get('/x')).toEqual({ data: { data: [1] }, headers: expect.objectContaining({ 'content-disposition': 'attachment' }) });

    fetch.mockResolvedValueOnce(answer(200, 'a;b'));
    const { data } = await api.get('/transactions/export', { responseType: 'blob' });
    expect(data.size).toBe(3);
  });

  it('throws what the API said, and nothing where a page came instead of JSON', async () => {
    fetch.mockResolvedValueOnce(answer(409, '{"code":"BUDGET_EXISTS"}'));
    const refused = await api.post('/budgets', {}).catch((error) => error);
    expect(refused).toBeInstanceOf(RequestError);
    expect(refused.response).toEqual({ status: 409, data: { code: 'BUDGET_EXISTS' } });

    fetch.mockResolvedValueOnce(answer(502, '<html>starting</html>'));
    await expect(api.get('/budgets')).rejects.toMatchObject({ response: { status: 502, data: undefined } });
  });

  it('throws without a response when nobody answers, and remembers that', async () => {
    await api.get('/budgets');
    expect(didAnswer()).toBe(true);

    fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const lost = await api.get('/budgets').catch((error) => error);
    expect(lost).toBeInstanceOf(RequestError);
    expect(lost.response).toBeUndefined();
    expect(didAnswer()).toBe(false);
  });

  it('is given up after its time, or when the caller says so', async () => {
    vi.useFakeTimers();
    fetch.mockImplementation((_address, { signal }) => new Promise((_resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const slow = api.get('/health', { timeout: 5000 });
    vi.advanceTimersByTime(4999);
    expect(sent().signal.aborted).toBe(false);
    vi.advanceTimersByTime(1);
    await expect(slow).rejects.toBeInstanceOf(RequestError);

    const caller = new AbortController();
    const left = api.get('/transactions', { signal: caller.signal });
    caller.abort();
    await expect(left).rejects.toBeInstanceOf(RequestError);
  });
});

// Closes the tab: does the browser ask first?
function asksBeforeClosing() {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
}

describe('a page that is closed while a change is on its way', () => {
  it('is asked about first, but not for a login, a notification that is read, or a question', async () => {
    const asked = [];
    fetch.mockImplementation(async () => {
      asked.push(asksBeforeClosing());
      return answer(200);
    });
    await api.post('/transactions', {});
    await api.post('/auth/login', {});
    await api.patch('/notifications/n1/read');
    await api.get('/budgets');
    expect(asked).toEqual([true, false, false, false]);
    expect(asksBeforeClosing()).toBe(false);
  });

  it('is safe to close again after a change that failed', async () => {
    fetch.mockResolvedValueOnce(answer(500));
    await expect(api.post('/transactions', {})).rejects.toBeInstanceOf(RequestError);
    expect(asksBeforeClosing()).toBe(false);
  });

  it('does not take a small change with it: the browser still sends that one', async () => {
    await api.post('/transactions', { note: 'lunch' });
    expect(sent().keepalive).toBe(true);
    await api.delete('/transactions/t1');
    expect(sent().keepalive).toBe(true);
    // The browser refuses more than 64 kB of these at a time
    await api.post('/transactions/import', { rows: 'x'.repeat(60_000) });
    expect(sent().keepalive).toBe(false);
    await api.get('/budgets');
    expect(sent().keepalive).toBe(false);
  });
});

describe('a 401 from the API', () => {
  it('drops the token and asks for the Session expired dialog, without leaving the page', async () => {
    const { heard, stop } = listenTo(SESSION_EXPIRED_EVENT);
    localStorage.setItem('token', 'old');
    fetch.mockResolvedValueOnce(answer(401));

    await expect(api.get('/budgets')).rejects.toBeInstanceOf(RequestError);

    expect(heard).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('token')).toBeNull();
    stop();
  });

  it('is not about the session on /auth/ (a wrong password), or with another status', async () => {
    const { heard, stop } = listenTo(SESSION_EXPIRED_EVENT);
    localStorage.setItem('token', 'mine');

    fetch.mockResolvedValueOnce(answer(401));
    await expect(api.post('/auth/login', {})).rejects.toBeInstanceOf(RequestError);
    fetch.mockResolvedValueOnce(answer(403));
    await expect(api.get('/budgets')).rejects.toBeInstanceOf(RequestError);

    expect(heard).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBe('mine');
    stop();
  });

  it('for a token that was replaced in the meantime says nothing about the new one', async () => {
    const { heard, stop } = listenTo(SESSION_EXPIRED_EVENT);
    localStorage.setItem('token', 'old');
    fetch.mockImplementationOnce(async () => {
      localStorage.setItem('token', 'new'); // the password was changed
      return answer(401);
    });
    await expect(api.get('/notifications/unread-count')).rejects.toBeInstanceOf(RequestError);

    expect(heard).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBe('new');
    stop();
  });
});

describe('a write', () => {
  it('tells the app what it changed: what the API says, else the name of the route', async () => {
    const { heard, stop } = listenTo(DATA_CHANGED_EVENT);
    fetch.mockResolvedValueOnce(answer(200, '{}', { 'X-Changed': 'debts,transactions' }));
    await api.patch('/debts/d1', {});
    expect(heard.mock.lastCall[0].detail).toEqual({ resources: ['debts', 'transactions'] });

    await api.patch('/admin/users/u1/status', {});
    expect(heard.mock.lastCall[0].detail).toEqual({ resources: ['admin'] });
    expect(heard).toHaveBeenCalledTimes(2);
    stop();
  });

  it('says nothing when it was refused, and reading says nothing either', async () => {
    const { heard, stop } = listenTo(DATA_CHANGED_EVENT);
    await api.get('/budgets');
    fetch.mockResolvedValueOnce(answer(400));
    await expect(api.post('/budgets', {})).rejects.toBeInstanceOf(RequestError);
    expect(heard).not.toHaveBeenCalled();
    stop();
  });

  it('names the live connection of this device, so the server does not tell it about its own change', async () => {
    setSocketId('socket-1');
    await api.post('/budgets', {});
    expect(sent().headers).toHaveProperty('X-Socket-Id', 'socket-1');
    await api.get('/budgets');
    expect(sent().headers).not.toHaveProperty('X-Socket-Id');
  });
});

describe('an answer that is still the newest', () => {
  const numbers = () => answer(200, '{"data":[1]}', { ETag: '"a"' });
  const unchanged = () => new Response(null, { status: 304, headers: { ETag: '"a"' } });

  it('is not sent again: the one of the last time counts', async () => {
    fetch.mockResolvedValueOnce(numbers()).mockResolvedValueOnce(unchanged());
    const first = await api.get('/wallets');
    expect(sent().headers).not.toHaveProperty('If-None-Match');
    expect(await api.get('/wallets')).toEqual(first);
    expect(sent().headers).toHaveProperty('If-None-Match', '"a"');
  });

  it('belongs to its address, to its token, and to nobody after a log out', async () => {
    localStorage.setItem('token', 'mine');
    fetch.mockImplementation(async () => numbers());
    await api.get('/wallets');
    await api.get('/budgets', { params: { month: '2026-10' } });
    expect(sent().headers).not.toHaveProperty('If-None-Match');
    localStorage.setItem('token', 'another');
    await api.get('/wallets');
    expect(sent().headers).not.toHaveProperty('If-None-Match');
    forgetEtags();
    await api.get('/wallets');
    expect(sent().headers).not.toHaveProperty('If-None-Match');
  });

  it('is asked for as a new one when it was forgotten on the way', async () => {
    fetch.mockResolvedValueOnce(numbers());
    await api.get('/wallets');
    fetch.mockImplementationOnce(async () => {
      forgetEtags();
      return unchanged();
    });
    fetch.mockResolvedValueOnce(answer(200, '{"data":[2]}'));
    expect((await api.get('/wallets')).data).toEqual({ data: [2] });
  });
});

describe('something new that is sent', () => {
  const keyOfLast = () => sent().headers['Idempotency-Key'];
  const lost = () => fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));

  it('has a key of its own every time', async () => {
    await api.post('/transactions', { amount: 35000 });
    const first = keyOfLast();
    expect(first).toMatch(/^[\w-]{36}$/);
    await api.post('/transactions', { amount: 35000 });
    expect(keyOfLast()).not.toBe(first);
    await api.patch('/transactions/t1', { amount: 1 });
    expect(keyOfLast()).toBeUndefined();
  });

  it('keeps its key while nobody knows whether it was saved, so it is saved once', async () => {
    lost();
    await expect(api.post('/transactions', { amount: 1 })).rejects.toBeInstanceOf(RequestError);
    const key = keyOfLast();
    fetch.mockResolvedValueOnce(answer(502));
    await expect(api.post('/transactions', { amount: 1 })).rejects.toBeInstanceOf(RequestError);
    expect(keyOfLast()).toBe(key);
    await api.post('/transactions', { amount: 2 });
    expect(keyOfLast()).not.toBe(key);
    await api.post('/transactions', { amount: 1 });
    expect(keyOfLast()).toBe(key);
    // Saved now: the next one is another coffee
    await api.post('/transactions', { amount: 1 });
    expect(keyOfLast()).not.toBe(key);
  });

  it('gets a new key after the API said no, and after a while', async () => {
    fetch.mockResolvedValueOnce(answer(400));
    await expect(api.post('/budgets', { amount: 1 })).rejects.toBeInstanceOf(RequestError);
    const refused = keyOfLast();
    lost();
    await expect(api.post('/budgets', { amount: 1 })).rejects.toBeInstanceOf(RequestError);
    const unknown = keyOfLast();
    expect(unknown).not.toBe(refused);
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60 * 1000 });
    await api.post('/budgets', { amount: 1 });
    expect(keyOfLast()).not.toBe(unknown);
  });
});

describe('an edit of something that was changed on another device', () => {
  it('is refused: the app asks for the newest one, and may then save on top of it', async () => {
    const { heard, stop } = listenTo(DATA_CHANGED_EVENT);
    const seen = { _id: 'g1', version: 3 };
    expect(seenVersion(seen)).toBe(3);
    fetch.mockResolvedValueOnce(answer(409, '{"code":"VERSION_CONFLICT","data":{"_id":"g1","version":5}}'));
    await expect(api.put('/goals/g1', { version: 3 })).rejects.toBeInstanceOf(RequestError);
    expect(heard.mock.lastCall[0].detail).toEqual({ resources: ['goals'] });
    expect(seenVersion(seen)).toBe(5);
    expect(seenVersion({ _id: 'g1', version: 6 })).toBe(6);
    expect(seenVersion({ _id: 'g2' })).toBeUndefined();
    stop();
  });
});

// The bar at the top of the page (hooks/useTopProgress.js)
describe('the count of requests somebody waits for', () => {
  async function countedDuring(call) {
    let during = null;
    fetch.mockImplementationOnce(async () => {
      during = getActiveRequests();
      return answer(200);
    });
    await call();
    return during;
  }

  it('goes up while a change is saved and back down after an answer or an error', async () => {
    expect(await countedDuring(() => api.post('/budgets', {}))).toBe(1);
    expect(getActiveRequests()).toBe(0);

    fetch.mockResolvedValueOnce(answer(500));
    await expect(api.post('/budgets', {})).rejects.toBeInstanceOf(RequestError);
    expect(getActiveRequests()).toBe(0);
  });

  it('knows a file that is being made, but no question of a page and nothing the bell does', async () => {
    expect(await countedDuring(() => api.get('/transactions/export', { responseType: 'blob' }))).toBe(1);
    expect(await countedDuring(() => api.get('/budgets'))).toBe(0);
    expect(await countedDuring(() => api.get('/notifications/unread-count'))).toBe(0);
    expect(await countedDuring(() => api.patch('/notifications/n1/read'))).toBe(0);
  });
});

// The server names the default categories of a new account in this language. It also writes the notes of the savings
// lines in it, as long as the account has not saved a language of its own.
describe('the X-Language header', () => {
  it.each([
    ['get', '/categories'],
    ['post', '/goals/g1/contributions'],
    ['put', '/goals/g1'],
    ['patch', '/debts/d1'],
    ['delete', '/debts/d1'],
    // Also before there is a session, and from the bell, which asks in the background
    ['post', '/auth/register'],
    ['get', '/notifications/unread-count'],
  ])('goes out with %s %s', async (method, url) => {
    await api[method](url);
    expect(sent().headers['X-Language']).toBe('en');
    await i18n.changeLanguage('vi');
    await api[method](url);
    expect(sent().headers['X-Language']).toBe('vi');
  });

  it.each(LANGUAGES.map(({ name, code }) => [name, code]))('names %s with a code the server knows', async (_name, code) => {
    await i18n.changeLanguage(code);
    await api.get('/categories');
    expect(sent().headers['X-Language']).toBe(code);
    expect(isLanguage(sent().headers['X-Language'])).toBe(true);
  });
});

// What a request throws when the API answers with an error
const apiError = (data) => new RequestError('refused', { response: { status: 400, data } });

describe('getErrorMessage', () => {
  it('translates by code, not by the English message', async () => {
    const error = apiError({ success: false, message: 'Email is already registered', code: 'EMAIL_TAKEN' });
    expect(getErrorMessage(error)).toBe('Email is already registered');

    await i18n.changeLanguage('vi');
    expect(getErrorMessage(error)).toBe('Email này đã được đăng ký');

    await i18n.changeLanguage('ja');
    expect(getErrorMessage(error)).toBe('このメールアドレスはすでに登録されています');
  });

  it('shows the message of the API when there is no code, or an unknown one', async () => {
    await i18n.changeLanguage('de');
    expect(getErrorMessage(apiError({ success: false, message: 'Old server text' }))).toBe('Old server text');
    expect(getErrorMessage(apiError({ success: false, message: 'New text', code: 'NOT_KNOWN_YET' }))).toBe('New text');
  });

  it('has its own text without a message, and when the server cannot be reached', async () => {
    expect(getErrorMessage(apiError(undefined))).toBe('Something went wrong. Please try again.');
    expect(getErrorMessage(new RequestError('lost'))).toBe('Cannot reach the server. Please try again.');

    await i18n.changeLanguage('de');
    expect(getErrorMessage(new RequestError('lost'))).toBe('Der Server ist nicht erreichbar. Bitte versuche es erneut.');
  });
});

describe('translateApiError', () => {
  it('fills in the params of an import row', async () => {
    const row = { code: 'IMPORT_CATEGORY_NOT_FOUND', message: 'x', params: { name: 'Pets', type: 'expense' } };
    expect(translateApiError(row)).toBe('Category "Pets" (expense) not found');

    await i18n.changeLanguage('fr');
    expect(translateApiError(row)).toBe('Catégorie « Pets » (expense) introuvable');
  });
});
