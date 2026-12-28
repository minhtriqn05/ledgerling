import api from './client.ts';
import type { AnswerOf } from './types.ts';

// The parts of a page that are asked for in the same moment travel in one request:
//   the numbers of a month (the Dashboard)    ->  GET /dashboard?month=...  (with the wallets, the goals and the debts)
//   the lists to choose from (a form, a filter)  ->  GET /lookups?lists=categories,wallets
//   both of them for one page (Transactions)     ->  GET /lookups?lists=summary,categories,wallets&month=...
// A part that is asked for alone uses its own route. The cards of a page need not know each other for this: React runs what
// they all do when the page opens in one go, and the request leaves at the end of it.

type Parts = Omit<AnswerOf<'GET /dashboard'>, 'month'> & Required<AnswerOf<'GET /lookups'>>;
type Name = keyof Parts;
type Params = Record<string, string | number | undefined>;

interface Part {
  name: Name;
  url: string;
  params?: Params;
  resolve: (answer: unknown) => void;
  reject: (error: unknown) => void;
}

const OF_A_MONTH: Name[] = ['summary', 'daily', 'insights', 'budgets', 'recent'];
const ON_THE_DASHBOARD: Name[] = [...OF_A_MONTH, 'wallets', 'goals', 'debts'];
const LISTS: Name[] = ['summary', 'categories', 'wallets', 'templates', 'tags'];

async function askAlone({ url, params, resolve, reject }: Part) {
  try {
    const { data } = await (params ? api.get(url, { params }) : api.get(url));
    resolve(data.data);
  } catch (error) {
    reject(error);
  }
}

const isNotThereYet = (error: unknown) => [404, 400].includes((error as { response?: { status: number } }).response?.status ?? 0);

// Every part of the answer goes to the one who asked for it. For some minutes after a deploy the app can be newer than the
// API: a route that is not there yet answers 404, one that does not know a part 400, and each part then uses its own.
async function askForAll(parts: Part[], url: string, params: Params) {
  try {
    const { data } = await api.get<{ data: Partial<Parts> }>(url, { params });
    parts.forEach(({ name, resolve }) => resolve(data.data[name]));
  } catch (error) {
    parts.forEach((part) => (isNotThereYet(error) ? askAlone(part) : part.reject(error)));
  }
}

let waiting: Part[] | null = null;

function sendAll() {
  let parts = waiting ?? [];
  waiting = null;
  function take(wanted: (part: Part) => boolean) {
    const taken = parts.filter(wanted);
    parts = parts.filter((part) => !taken.includes(part));
    return taken;
  }

  const [first, second] = parts.filter(({ name }) => OF_A_MONTH.includes(name));
  if (first && second) {
    const month = first.params?.month;
    void askForAll(take(({ name, params }) => ON_THE_DASHBOARD.includes(name) && (params?.month ?? month) === month), '/dashboard', { month });
  }
  const isList = ({ name }: Part) => LISTS.includes(name);
  if (parts.filter(isList).length > 1) {
    const lists = take(isList);
    const month = lists.find(({ params }) => params?.month)?.params?.month;
    void askForAll(lists, '/lookups', { lists: lists.map(({ name }) => name).join(','), ...(month && { month }) });
  }
  parts.forEach(askAlone);
}

// Resolves to one of the parts above. Alone it is GET url with these params.
export function askTogether<Wanted extends Name>(name: Wanted, url: string, params?: Params) {
  return new Promise<Parts[Wanted]>((resolve, reject) => {
    if (!waiting) {
      waiting = [];
      queueMicrotask(sendAll);
    }
    waiting.push({ name, url, params, resolve: resolve as Part['resolve'], reject });
  });
}
