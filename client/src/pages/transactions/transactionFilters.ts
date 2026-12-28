import type { TransactionFilters } from '../../api/transactions.ts';
import type { Transaction } from '../../api/types.ts';
import { transactionsWith } from '../../data/queries.ts';
import { isTag } from '../../utils/tags.ts';
import { currentMonth, isAppDay, isAppMonth, toDateInput } from '../../utils/vnDate.ts';

// Every filter of the Transactions page lives in the address
// (?month=2026-10&kind=expense&category=...&wallet=...&tag=work&q=coffee&sort=-amount&from=...&to=...&page=2),
// so F5 or a shared link shows the same list. These functions read it and write it.

// The values the API accepts; the label is the translation key transactions.sort.<key>
export const SORT_OPTIONS = [
  { value: '-date', key: 'newest' },
  { value: 'date', key: 'oldest' },
  { value: '-amount', key: 'highest' },
  { value: 'amount', key: 'lowest' },
] as const;
// What somebody tells apart, the "kind" of the API: savings lines are no expenses here. The label is transactions.kinds.<kind>.
export const KINDS = ['all', 'expense', 'income', 'saving', 'debt'] as const;

type Sort = (typeof SORT_OPTIONS)[number]['value'];
const DEFAULT_SORT: Sort = '-date';

// A search looks through everything that was ever written down, not only through the month: a range that starts here
const FIRST_DAY = '2000-01-01';

const OBJECT_ID_REGEX = /^[0-9a-f]{24}$/i;

// A value that is missing or hand-edited into nonsense falls back to its default, so the API never gets a value it
// refuses (that would show an error screen instead of the list).
export function readFilters(searchParams: URLSearchParams) {
  const param = (key: string) => searchParams.get(key) ?? '';
  const tag = param('tag').toLowerCase();
  const page = Number(param('page'));
  let from = isAppDay(param('from')) ? param('from') : '';
  let to = isAppDay(param('to')) ? param('to') : '';
  // A range that ends before it starts is dropped
  if (from && to && from > to) {
    from = '';
    to = '';
  }
  return {
    month: isAppMonth(param('month')) ? param('month') : currentMonth(),
    kind: KINDS.find((kind) => kind === param('kind')) ?? 'all',
    categoryId: OBJECT_ID_REGEX.test(param('category')) ? param('category') : 'all',
    walletId: OBJECT_ID_REGEX.test(param('wallet')) ? param('wallet') : 'all',
    tag: isTag(tag) ? tag : '',
    q: param('q').trim(),
    // A sort of the address that is one of the options is one of theirs
    sort: SORT_OPTIONS.some((option) => option.value === param('sort')) ? (param('sort') as Sort) : DEFAULT_SORT,
    from,
    to,
    hasRange: Boolean(from || to),
    page: Number.isInteger(page) && page >= 1 ? page : 1,
  };
}

export type Filters = ReturnType<typeof readFilters>;
// What can be written into the address, by the names it has there
export type Changes = Partial<Record<'month' | 'kind' | 'category' | 'wallet' | 'tag' | 'q' | 'sort' | 'from' | 'to' | 'page', string | number>>;

// Values that mean "no filter" are left out of the address, so it stays short.
const URL_DEFAULTS: Partial<Record<string, string>> = { kind: 'all', category: 'all', wallet: 'all', sort: DEFAULT_SORT, page: '1' };

// Copies the params of the address and applies changes ({ key: value }; '' removes the key).
// The page goes back to 1 unless the change sets it: a new filter always starts at the first page.
export function withChanges(current: URLSearchParams, changes: Changes) {
  const next = new URLSearchParams(current);
  if (!('page' in changes)) next.delete('page');
  Object.entries(changes).forEach(([key, value]) => {
    const text = String(value);
    if (text === '' || text === URL_DEFAULTS[key]) next.delete(key);
    else next.set(key, text);
  });
  return next;
}

// The filters as the API wants them. A date range replaces the month (the API refuses both).
type Chosen = Pick<Filters, 'month' | 'kind' | 'categoryId' | 'walletId' | 'tag' | 'q' | 'sort' | 'from' | 'to'>;
export function toApiFilters({ month, kind, categoryId, walletId, tag, q, sort, from, to }: Chosen) {
  const filters: TransactionFilters = { sort };
  if (from || to) {
    if (from) filters.from = from;
    if (to) filters.to = to;
  } else if (q) {
    filters.from = FIRST_DAY;
  } else {
    filters.month = month;
  }
  if (kind !== 'all') filters.kind = kind;
  if (categoryId !== 'all') filters.categoryId = categoryId;
  if (walletId !== 'all') filters.walletId = walletId;
  if (tag) filters.tag = tag;
  if (q) filters.q = q;
  return filters;
}

// What the page asks with these filters: one page of the list, with the sums of its days
export const questionOf = (filters: Filters) => transactionsWith({ ...toApiFilters(filters), page: filters.page, days: true });

// Whether the list can be empty although the month has transactions
type Narrowing = Pick<Filters, 'kind' | 'categoryId' | 'walletId' | 'tag' | 'q' | 'hasRange'>;
export const isNarrowed = ({ kind, categoryId, walletId, tag, q, hasRange }: Narrowing) =>
  Boolean(kind !== 'all' || categoryId !== 'all' || walletId !== 'all' || tag || q || hasRange);

// The changes that bring a transaction on screen: its month (leaving any date range), no category, wallet or tag it does
// not have, no other kind, and no search (the note may not match it). The sort stays.
export interface Place {
  type: Transaction['type'];
  goal?: unknown;
  date: string;
  category: { _id: string };
  wallet?: { _id: string };
  tags?: string[];
}
export function changesToShow(
  { type, goal, date, category, wallet, tags }: Place,
  { kind, categoryId, walletId, tag }: Pick<Filters, 'kind' | 'categoryId' | 'walletId' | 'tag'>
) {
  return {
    month: toDateInput(date).slice(0, 7),
    from: '',
    to: '',
    q: '',
    kind: kind === (goal ? 'saving' : type) ? kind : '',
    category: categoryId === category._id ? categoryId : '',
    wallet: walletId === wallet?._id ? walletId : '',
    tag: tags?.includes(tag) ? tag : '',
  };
}
