import type { Query, QueryKey } from '@tanstack/react-query';
import { queryClient } from './queryClient.ts';

// Changes on screen before the API has answered (patch), and what its answer then says (keep).

// What a kept answer (a query of the library) went through on screen since the API sent it, step by step, so one change can
// be taken back while a later one stays
type Update = (data: unknown, key: QueryKey) => unknown;
interface Step {
  update: Update;
  before: unknown;
  after: unknown;
}
const history = new WeakMap<Query, Step[]>();
const dataOf = ({ queryKey }: Query): unknown => queryClient.getQueryData(queryKey);
// The answer is as old as it was: what waits on this device still has to be laid over it (outbox/overlay.ts)
const sameAge = ({ state }: Query) => ({ updatedAt: state.dataUpdatedAt });
const keptUnder = (key: QueryKey) => queryClient.getQueryCache().findAll({ queryKey: key });

// Steps end with the next answer of the API, or with anything else that has changed what the last one left
function stepsOf(query: Query) {
  const steps = history.get(query) ?? [];
  return steps.at(-1)?.after === dataOf(query) ? steps : [];
}

// Returns the step, or null when update returns the answer as it was
function addStep(query: Query, update: Update): Step | null {
  const before = dataOf(query);
  const next = before === undefined ? before : update(before, query.queryKey);
  if (next === before) return null;
  const steps = stepsOf(query);
  const step = { update, before, after: queryClient.setQueryData(query.queryKey, next, sameAge(query)) };
  history.set(query, [...steps, step]);
  return step;
}

// Leaves one step out and does the later ones once more
function takeBack(query: Query, step: Step) {
  const steps = stepsOf(query);
  const place = steps.indexOf(step);
  if (place < 0) return;
  const later = steps.slice(place + 1);
  const left = [...steps.slice(0, place), ...later];
  const data = later.reduce((before, other) => {
    other.before = before;
    return other.update(before, query.queryKey);
  }, step.before);
  const after = queryClient.setQueryData(query.queryKey, data, sameAge(query));
  const last = left.at(-1);
  if (last) last.after = after;
  history.set(query, left);
}

// Runs update(data, key) on every kept answer whose key starts with `key`, and returns what takes the change back. An
// answer that update returns as it was is left alone. A request for a changed one that is on its way does not know the
// change and would undo it on screen, so it is stopped: the write that follows asks again (changes.ts), and so does undo.
// Which data is kept under a key, the caller knows (queries.ts).
export function patch<Data>(key: QueryKey, update: (data: Data, key: QueryKey) => Data) {
  const changed = keptUnder(key).flatMap((query) => {
    const step = addStep(query, update as Update);
    if (!step) return [];
    void queryClient.cancelQueries({ queryKey: query.queryKey, exact: true });
    return [{ query, step }];
  });
  return function undo() {
    changed.forEach(({ query, step }) => {
      takeBack(query, step);
      void queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true });
    });
  };
}

// One undo for several changes
export const joined = (...undos: (() => void)[]) => () => undos.forEach((undo) => undo());

// Something with an id
export interface Item {
  _id: string;
}
// In a list on screen: it is being saved (true) and locked, and what only the API can work out is not there yet
export type Shown<Saved> = Saved & { saving?: boolean };

let nextId = 0;
// The id of something until the API gives it one
export const temporaryId = () => `new-${++nextId}`;
export const isNew = ({ _id }: Item) => _id.startsWith('new-');

const firstIds = new Map<string, string>();
const newIds = new Map<string, string>();
// For the key of a row or a card: it stays the same when the API gives a new thing its id, so it is not drawn from nothing again
export const stableKey = ({ _id }: Item) => firstIds.get(_id) ?? _id;

export function nowCalled(temporary: string, id: string) {
  if (temporary === id) return;
  firstIds.set(id, temporary);
  newIds.set(temporary, id);
}
// For a drawer that is open since before the API gave a new thing its id
export const idNow = (id: string) => newIds.get(id) ?? id;

// The API has answered: update(data) puts what it said into the kept answers. What is on screen has been asked for again by
// now (changes.ts), and that request goes on; the rest still has to be asked for when its page opens.
export function keep<Data>(key: QueryKey, update: (data: Data, key: QueryKey) => Data) {
  keptUnder(key).forEach((query) => addStep(query, update as Update));
  void queryClient.invalidateQueries({ queryKey: key, refetchType: 'none' });
}

// What is kept is known to be wrong, and the new answer did not come: the page shows its error instead
export function forget(key: QueryKey) {
  queryClient.getQueryCache().find({ queryKey: key, exact: true })?.setState({ data: undefined });
}

// The item takes the place of the one with its id, or of the one it was shown as before it had an id
function put<Saved extends Item>(list: Saved[], item: Saved, shownAs = item._id) {
  const place = list.findIndex(({ _id }) => _id === shownAs || _id === item._id);
  return place < 0 ? [...list, item] : list.map((other, index) => (index === place ? item : other));
}

// Something of a kept list that is about to be saved: { show, send }, for save(send, show) of hooks/useSave.ts.
// It is in the list at once, marked `saving`: it is locked, and what only the API can work out is not there yet. The answer
// then takes its place. Without show, the list waits for the answer. sort: the order of the list (order.ts), when that is
// not the order in which things were added.
export function savedIn<Saved extends Item>(
  key: QueryKey,
  item: Partial<Saved>,
  request: () => Promise<Saved>,
  sort: (list: Saved[]) => Saved[] = (list) => list
) {
  const _id = item._id ?? temporaryId();
  return {
    show: () => patch<Saved[]>(key, (list) => sort(put(list, { ...item, _id, saving: true } as Shown<Saved>))),
    async send() {
      const saved = await request();
      nowCalled(_id, saved._id);
      keep<Saved[]>(key, (list) => sort(put(list, saved, _id)));
      return saved;
    },
  };
}

// Changes one thing of a kept list, or takes it out
export const changeIn = <Saved extends Item>(key: QueryKey, id: string, changes: Partial<Shown<Saved>>) =>
  patch<Saved[]>(key, (list) => list.map((item) => (item._id === id ? { ...item, ...changes } : item)));
export const takeFrom = (key: QueryKey, id: string) => patch<Item[]>(key, (list) => list.filter((item) => item._id !== id));

// One page of a long list ({ items, meta }) without some of its items, which do not count in its total any more. It is the
// same object when none of them is on it.
export interface Rows {
  items: Item[];
  meta?: { total?: number };
}
export function pageWithout<Page extends Rows>(page: Page, isGone: (id: string) => boolean): Page {
  const items = page.items.filter(({ _id }) => !isGone(_id));
  const gone = page.items.length - items.length;
  if (gone === 0) return page;
  return { ...page, items, meta: page.meta && { ...page.meta, total: (page.meta.total ?? gone) - gone } };
}

export const takeFromPages = (key: QueryKey, ...ids: string[]) => patch<Rows>(key, (page) => pageWithout(page, (id) => ids.includes(id)));
