import i18n from '../i18n/index.ts';
import { holdPage } from '../utils/leaving.ts';
import { noteAnswer, requestFinished, requestStarted } from '../utils/requestTracker.ts';
import { SESSION_EXPIRED_EVENT } from '../utils/sessionEvents.ts';
import { heldUntil } from './hold.ts';
import { takeNewToken } from './newToken.ts';
import { keyFor, noteSent } from './sendKeys.ts';
import { answerAgain, etagOf, rememberAnswer } from './unchanged.ts';
import { noteNewest, type Versioned } from './versions.ts';

// Every request of the app goes through here: the address of the API, the token, the language, and what a write changed.
//   const { data, headers } = await api.get('/budgets', { params: { month } });
// A request that fails throws a RequestError. Its `response` is { status, data } when the API answered, and missing when
// it did not (no connection, given up).
export interface ErrorBody {
  code?: string;
  message?: string;
  params?: Record<string, string | number>;
  data?: unknown;
}
interface FailedResponse {
  status: number;
  data?: ErrorBody | Blob;
}

export class RequestError extends Error {
  response?: FailedResponse;

  constructor(message: string, { response, cause }: { response?: FailedResponse; cause?: unknown } = {}) {
    super(message, { cause });
    this.name = 'RequestError';
    this.response = response;
  }
}

// What the API said about a request that failed, whoever threw the error
const hasAnswer = (error: unknown): error is { response: FailedResponse } => Boolean((error as Partial<RequestError> | undefined)?.response);

export function bodyOf(error: unknown): ErrorBody | undefined {
  if (!hasAnswer(error)) return undefined;
  const { data } = error.response;
  return data instanceof Blob ? undefined : data;
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
export interface RequestOptions {
  params?: Record<string, unknown>;
  signal?: AbortSignal;
  timeout?: number;
  responseType?: 'blob';
  headers?: Record<string, string>;
  kept?: boolean; // the change is safe on the device until the API has it (outbox/)
}
interface Envelope {
  data: unknown;
  meta?: unknown;
}
export interface Answer<Data = Envelope> {
  data: Data;
  headers: Record<string, string>;
}

// Sent on `window` after a write that succeeded. detail.resources: what changed, in the words of docs/api-plan.md
// ("transactions", "goals"...), so the kept answers that show it are asked for again (data/changes.js).
export const DATA_CHANGED_EVENT = 'ledgerling:data-changed';

// The bar at the top of the page shows while a change is saved or a file is made. A page that asks for numbers knows better
// whether anybody waits for them (hooks/useTopProgress.js), and nobody waits for a notification that is marked as read.
const isWaitedFor = (method: Method, url: string, { responseType }: RequestOptions = {}) =>
  method === 'GET' ? responseType === 'blob' : !url.startsWith('/notifications');

// What would be lost if the page were closed before the answer: not a login, and not a notification that is marked as read
const isChange = (method: Method, url: string) => method !== 'GET' && !/^\/(auth|notifications)\//.test(url);

// A small change still reaches the API when the page is closed right after it (keepalive). The browser allows 64 kB for all
// requests of that kind together.
const SMALL = 8 * 1024;
const outlivesPage = (method: Method, text = '') => method !== 'GET' && text.length < SMALL;

// The open socket of this device (context/SocketContext.jsx). A write names it, so the server does not tell this device
// about its own change: the answer says what changed.
let socketId: string | null | undefined = null;
export function setSocketId(id: string | null | undefined) {
  socketId = id;
}

type Token = string | null;

function headersOf(method: Method, body: unknown, token: Token) {
  // The language the app shows: the server writes in it what it makes for this person (the default categories of a new
  // account, the note of a savings line) when the account has no language saved
  const headers: Record<string, string> = { 'X-Language': i18n.resolvedLanguage || i18n.language };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (socketId && method !== 'GET') headers['X-Socket-Id'] = socketId;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return headers;
}

function addressOf(url: string, params: Record<string, unknown> = {}) {
  const given = Object.entries(params).filter(([, value]) => value !== undefined);
  const query = new URLSearchParams(given.map(([name, value]) => [name, String(value)])).toString();
  return `${import.meta.env.VITE_API_URL}${url}${query && `?${query}`}`;
}

// A request is given up when the caller says so (signal) or when it takes longer than `timeout` ms.
async function fetchWithin(timeout: number | undefined, signal: AbortSignal | undefined, address: string, options: RequestInit) {
  const giveUp = new AbortController();
  const stop = () => giveUp.abort();
  signal?.addEventListener('abort', stop);
  const timer = timeout ? setTimeout(stop, timeout) : undefined;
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
const readBody = (response: Response, type?: 'blob'): Promise<unknown> =>
  type === 'blob' ? response.blob() : response.json().catch(() => undefined);

// null: nothing has changed since the answer whose ETag was sent along
async function send(method: Method, url: string, body: unknown, token: Token, options: RequestOptions = {}): Promise<Answer<unknown> | null> {
  const { params, signal, timeout, responseType, headers } = options;
  const text = JSON.stringify(body) as string | undefined;
  const response = await fetchWithin(timeout, signal, addressOf(url, params), {
    method,
    headers: { ...headersOf(method, body, token), ...headers },
    body: text,
    keepalive: outlivesPage(method, text),
  });
  takeNewToken(response.headers, token);
  if (response.status === 304) return null;
  const data = await readBody(response, responseType);
  if (!response.ok) throw new RequestError(`The API answered ${response.status}`, { response: { status: response.status, data: data as ErrorBody | Blob } });
  return { data, headers: Object.fromEntries(response.headers) };
}

// A question names the answer it already has. A file is never kept.
async function ask(url: string, token: Token, options: RequestOptions = {}) {
  if (options.responseType) return send('GET', url, undefined, token, options);
  const address = addressOf(url, options.params);
  const etag = etagOf(address, token);
  const answer = await send('GET', url, undefined, token, { ...options, headers: { ...options.headers, ...(etag && { 'If-None-Match': etag }) } });
  // Between the question and this answer it may have been forgotten (a log out): then it is asked for as if it were new
  if (answer === null) return answerAgain(address) ?? send('GET', url, undefined, token, options);
  rememberAnswer(address, token, answer);
  return answer;
}

// No answer at all counts as a server in trouble
const statusOf = (error: unknown) => (hasAnswer(error) ? error.response.status : 503);

// A POST that is sent a second time because no answer came is saved once
async function add(url: string, body: unknown, token: Token, options?: RequestOptions) {
  const text = JSON.stringify(body) as string | undefined;
  const key = keyFor(url, text, token);
  try {
    const answer = await send('POST', url, body, token, { ...options, headers: { 'Idempotency-Key': key } });
    noteSent(url, text, token, key, true);
    return answer;
  } catch (error) {
    noteSent(url, text, token, key, statusOf(error) < 500);
    throw error;
  }
}

function sendAs(method: Method, url: string, body: unknown, token: Token, options?: RequestOptions) {
  if (method === 'GET') return ask(url, token, options);
  return method === 'POST' ? add(url, body, token, options) : send(method, url, body, token, options);
}

// The token is missing, wrong or too old: it goes, and the app is told. AuthContext shows the "Session expired" dialog, so
// the page stays on screen and the login comes back to it. Not for /auth/*: a wrong password has its own message there, and
// the first question about an old token its own answer (context/useSessionCheck.js). And not when there is another token by
// now (a new login, a changed password): an answer that comes late says nothing about that one.
function noticeExpired(url: string, error: unknown, token: Token) {
  if (statusOf(error) !== 401 || url.startsWith('/auth/') || localStorage.getItem('token') !== token) return;
  localStorage.removeItem('token');
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

// A route that names nothing changed itself: /admin/users/1 changed "admin"
function noticeChange(url: string, headers: Record<string, string> = {}) {
  const changed = headers['x-changed'] ?? url.split('/')[1] ?? '';
  window.dispatchEvent(new CustomEvent(DATA_CHANGED_EVENT, { detail: { resources: changed.split(',') } }));
}

// The API refused to write over a change this device has not seen: what the app shows of it is old
function noticeOutdated(url: string, error: unknown) {
  const body = bodyOf(error);
  if (body?.code !== 'VERSION_CONFLICT') return;
  noteNewest(body.data as Versioned);
  noticeChange(url);
}

// Tells the rest of the app that a request runs, and returns what says that it is over
function announce(method: Method, url: string, options?: RequestOptions) {
  if (options?.kept) return () => {};
  const release = isChange(method, url) ? holdPage() : null;
  const waited = isWaitedFor(method, url, options);
  if (waited) requestStarted();
  return () => {
    if (waited) requestFinished();
    release?.();
  };
}

// Before there is a session (hold.ts). A request that brings its own token goes at once, and so does the one for the session.
async function waitForSession(url: string, options?: RequestOptions) {
  const session = heldUntil();
  if (!session || url.startsWith('/auth/') || options?.headers?.Authorization) return;
  await session;
  if (!localStorage.getItem('token')) throw new RequestError('There is no session any more');
}

async function request<Data>(method: Method, url: string, body: unknown, options?: RequestOptions) {
  if (heldUntil()) await waitForSession(url, options);
  const over = announce(method, url, options);
  const token = localStorage.getItem('token');
  try {
    const answer = await sendAs(method, url, body, token, options);
    if (method !== 'GET') noticeChange(url, answer?.headers);
    return answer as Answer<Data>;
  } catch (error) {
    noticeExpired(url, error, token);
    noticeOutdated(url, error);
    throw error;
  } finally {
    over();
  }
}

const api = {
  get: <Data = Envelope>(url: string, options?: RequestOptions) => request<Data>('GET', url, undefined, options),
  post: <Data = Envelope>(url: string, body?: unknown, options?: RequestOptions) => request<Data>('POST', url, body, options),
  put: <Data = Envelope>(url: string, body?: unknown, options?: RequestOptions) => request<Data>('PUT', url, body, options),
  patch: <Data = Envelope>(url: string, body?: unknown, options?: RequestOptions) => request<Data>('PATCH', url, body, options),
  delete: <Data = Envelope>(url: string, { data, ...options }: RequestOptions & { data?: unknown } = {}) =>
    request<Data>('DELETE', url, data, options),
};

// An error from the API in the user's language: { code, message, params } -> the translation of errors.<code>.
// A code the client does not know (or no code at all) shows the English message of the server.
export function translateApiError({ code, message, params }: ErrorBody = {}) {
  if (code && i18n.exists(`errors.${code}`, params)) return i18n.t(`errors.${code}`, params);
  return message || i18n.t('errors.UNKNOWN');
}

// The text to show when a request failed. No response at all means the server cannot be reached.
export function getErrorMessage(error: unknown) {
  return hasAnswer(error) ? translateApiError(bodyOf(error)) : i18n.t('errors.NETWORK');
}

export default api;
