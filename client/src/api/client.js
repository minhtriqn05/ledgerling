import i18n from '../i18n/index.js';
import { holdPage } from '../utils/leaving.js';
import { noteAnswer, requestFinished, requestStarted } from '../utils/requestTracker.js';
import { SESSION_EXPIRED_EVENT } from '../utils/sessionEvents.js';
import { keyFor, noteSent } from './sendKeys.js';
import { answerAgain, etagOf, rememberAnswer } from './unchanged.js';
import { noteNewest } from './versions.js';

// Every request of the app goes through here: the address of the API, the token, the language, and what a write changed.
//   const { data, headers } = await api.get('/budgets', { params: { month } });
// A request that fails throws a RequestError. Its `response` is { status, data } when the API answered, and missing when
// it did not (no connection, given up).
export class RequestError extends Error {
  constructor(message, { response, cause } = {}) {
    super(message, { cause });
    this.name = 'RequestError';
    this.response = response;
  }
}

// Sent on `window` after a write that succeeded. detail.resources: what changed, in the words of docs/api-plan.md
// ("transactions", "goals"...), so the kept answers that show it are asked for again (data/changes.js).
export const DATA_CHANGED_EVENT = 'ledgerling:data-changed';

// The bar at the top of the page shows while a change is saved or a file is made. A page that asks for numbers knows better
// whether anybody waits for them (hooks/useTopProgress.js), and nobody waits for a notification that is marked as read.
const isWaitedFor = (method, url, { responseType } = {}) =>
  method === 'GET' ? responseType === 'blob' : !url.startsWith('/notifications');

// What would be lost if the page were closed before the answer: not a login, and not a notification that is marked as read
const isChange = (method, url) => method !== 'GET' && !/^\/(auth|notifications)\//.test(url);

// A small change still reaches the API when the page is closed right after it (keepalive). The browser allows 64 kB for all
// requests of that kind together.
const SMALL = 8 * 1024;
const outlivesPage = (method, text = '') => method !== 'GET' && text.length < SMALL;

// The open socket of this device (context/SocketContext.jsx). A write names it, so the server does not tell this device
// about its own change: the answer says what changed.
let socketId = null;
export function setSocketId(id) {
  socketId = id;
}

function headersOf(method, body, token) {
  // The language the app shows: the server writes in it what it makes for this person (the default categories of a new
  // account, the note of a savings line) when the account has no language saved
  const headers = { 'X-Language': i18n.resolvedLanguage || i18n.language };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (socketId && method !== 'GET') headers['X-Socket-Id'] = socketId;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return headers;
}

function addressOf(url, params = {}) {
  const query = new URLSearchParams(Object.entries(params).filter(([, value]) => value !== undefined)).toString();
  return `${import.meta.env.VITE_API_URL}${url}${query && `?${query}`}`;
}

// A request is given up when the caller says so (signal) or when it takes longer than `timeout` ms.
async function fetchWithin(timeout, signal, address, options) {
  const giveUp = new AbortController();
  const stop = () => giveUp.abort();
  signal?.addEventListener('abort', stop);
  const timer = timeout ? setTimeout(stop, timeout) : null;
  try {
    const response = await fetch(address, { ...options, signal: giveUp.signal });
    noteAnswer(true);
    return response;
  } catch (cause) {
    if (!signal?.aborted) noteAnswer(false);
    throw new RequestError('No answer from the API', { cause });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', stop);
  }
}

// A page instead of JSON (a proxy that answers for a server that is starting) counts as no text.
const readBody = (response, type) => (type === 'blob' ? response.blob() : response.json().catch(() => undefined));

async function send(method, url, body, token, { params, signal, timeout, responseType, headers } = {}) {
  const text = JSON.stringify(body);
  const response = await fetchWithin(timeout, signal, addressOf(url, params), {
    method,
    headers: { ...headersOf(method, body, token), ...headers },
    body: text,
    keepalive: outlivesPage(method, text),
  });
  if (response.status === 304) return { isUnchanged: true };
  const data = await readBody(response, responseType);
  if (!response.ok) throw new RequestError(`The API answered ${response.status}`, { response: { status: response.status, data } });
  return { data, headers: Object.fromEntries(response.headers) };
}

// A question names the answer it already has. A file is never kept.
async function ask(url, token, options = {}) {
  if (options.responseType) return send('GET', url, undefined, token, options);
  const address = addressOf(url, options.params);
  const etag = etagOf(address, token);
  const answer = await send('GET', url, undefined, token, { ...options, headers: etag && { 'If-None-Match': etag } });
  // Between the question and this answer it may have been forgotten (a log out): then it is asked for as if it were new
  if (answer.isUnchanged) return answerAgain(address) ?? send('GET', url, undefined, token, options);
  rememberAnswer(address, token, answer);
  return answer;
}

// A POST that is sent a second time because no answer came is saved once
async function add(url, body, token, options) {
  const text = JSON.stringify(body);
  const key = keyFor(url, text, token);
  try {
    const answer = await send('POST', url, body, token, { ...options, headers: { 'Idempotency-Key': key } });
    noteSent(url, text, token, key, true);
    return answer;
  } catch (error) {
    noteSent(url, text, token, key, error.response?.status < 500);
    throw error;
  }
}

function sendAs(method, url, body, token, options) {
  if (method === 'GET') return ask(url, token, options);
  return method === 'POST' ? add(url, body, token, options) : send(method, url, body, token, options);
}

// The token is missing, wrong or too old: it goes, and the app is told. AuthContext shows the "Session expired" dialog, so
// the page stays on screen and the login comes back to it. Not for /auth/*: a wrong password has its own message there, and
// the first question about an old token its own answer (context/useSessionCheck.js). And not when there is another token by
// now (a new login, a changed password): an answer that comes late says nothing about that one.
function noticeExpired(url, error, token) {
  if (error.response?.status !== 401 || url.startsWith('/auth/') || localStorage.getItem('token') !== token) return;
  localStorage.removeItem('token');
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// A route that names nothing changed itself: /admin/users/1 changed "admin"
function noticeChange(url, headers = {}) {
  const changed = headers['x-changed'] ?? url.split('/')[1];
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { resources: changed.split(',') } }));
}

// The API refused to write over a change this device has not seen: what the app shows of it is old
function noticeOutdated(url, { response }) {
  if (response?.data?.code !== 'VERSION_CONFLICT') return;
  noteNewest(response.data.data);
  noticeChange(url);
}

// Tells the rest of the app that a request runs, and returns what says that it is over
function announce(method, url, options) {
  const release = isChange(method, url) ? holdPage() : null;
  const waited = isWaitedFor(method, url, options);
  if (waited) requestStarted();
  return () => {
    if (waited) requestFinished();
    release?.();
  };
}

async function request(method, url, body, options) {
  const over = announce(method, url, options);
  const token = localStorage.getItem('token');
  try {
    const answer = await sendAs(method, url, body, token, options);
    if (method !== 'GET') noticeChange(url, answer.headers);
    return answer;
  } catch (error) {
    noticeExpired(url, error, token);
    noticeOutdated(url, error);
    throw error;
  } finally {
    over();
  }
}

const api = {
  get: (url, options) => request('GET', url, undefined, options),
  post: (url, body, options) => request('POST', url, body, options),
  put: (url, body, options) => request('PUT', url, body, options),
  patch: (url, body, options) => request('PATCH', url, body, options),
  delete: (url, { data, ...options } = {}) => request('DELETE', url, data, options),
};

// An error from the API in the user's language: { code, message, params } -> the translation of errors.<code>.
// A code the client does not know (or no code at all) shows the English message of the server.
export function translateApiError({ code, message, params } = {}) {
  if (code && i18n.exists(`errors.${code}`, params)) return i18n.t(`errors.${code}`, params);
  return message || i18n.t('errors.UNKNOWN');
}

// The text to show when a request failed. No response at all means the server cannot be reached.
export function getErrorMessage(error) {
  return error.response ? translateApiError(error.response.data) : i18n.t('errors.NETWORK');
}

export default api;
