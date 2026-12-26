import api from './client.js';

// The parts of a page that are asked for in the same moment travel in one request:
//   the numbers of a month (the Dashboard)    ->  GET /dashboard?month=...  (with the wallets, the goals and the debts)
//   the lists to choose from (a form, a filter)  ->  GET /lookups?lists=categories,wallets
// A part that is asked for alone uses its own route. The cards of a page need not know each other for this: React runs what
// they all do when the page opens in one go, and the request leaves at the end of it.

const OF_A_MONTH = ['summary', 'daily', 'insights', 'budgets', 'recent'];
const ON_THE_DASHBOARD = [...OF_A_MONTH, 'wallets', 'goals', 'debts'];
const LISTS = ['categories', 'wallets', 'templates', 'tags'];

async function askAlone({ url, params, resolve, reject }) {
  try {
    const { data } = await (params ? api.get(url, { params }) : api.get(url));
    resolve(data.data);
  } catch (error) {
    reject(error);
  }
}

// Every part of the answer goes to the one who asked for it. For some minutes after a deploy the app can be newer than the
// API: a route that is not there yet answers 404, and each part then uses its own.
async function askForAll(parts, url, params) {
  try {
    const { data } = await api.get(url, { params });
    parts.forEach(({ name, resolve }) => resolve(data.data[name]));
  } catch (error) {
    parts.forEach((part) => (error.response?.status === 404 ? askAlone(part) : part.reject(error)));
  }
}

let waiting = null;

function sendAll() {
  let parts = waiting;
  waiting = null;
  function take(wanted) {
    const taken = parts.filter(wanted);
    parts = parts.filter((part) => !taken.includes(part));
    return taken;
  }

  const [first, second] = parts.filter(({ name }) => OF_A_MONTH.includes(name));
  if (second) {
    const { month } = first.params;
    askForAll(take(({ name, params }) => ON_THE_DASHBOARD.includes(name) && (params?.month ?? month) === month), '/dashboard', { month });
  }
  const isList = ({ name }) => LISTS.includes(name);
  if (parts.filter(isList).length > 1) {
    const lists = take(isList);
    askForAll(lists, '/lookups', { lists: lists.map(({ name }) => name).join(',') });
  }
  parts.forEach(askAlone);
}

// Resolves to one of the parts above. Alone it is GET url with these params.
export function askTogether(name, url, params) {
  if (!waiting) {
    waiting = [];
    queueMicrotask(sendAll);
  }
  return new Promise((resolve, reject) => {
    waiting.push({ name, url, params, resolve, reject });
  });
}
