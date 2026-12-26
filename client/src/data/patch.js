import { queryClient } from './queryClient.js';

// Changes on screen before the API has answered (patch), and what its answer then says (keep).

// What a kept answer (a query of the library) went through on screen since the API sent it, step by step, so one change can
// be taken back while a later one stays
const history = new WeakMap(); // query -> [{ update, before, after }]
const dataOf = ({ queryKey }) => queryClient.getQueryData(queryKey);
const keptUnder = (key) => queryClient.getQueryCache().findAll({ queryKey: key });

// Steps end with the next answer of the API, or with anything else that has changed what the last one left
function stepsOf(query) {
  const steps = history.get(query) ?? [];
  return steps.at(-1)?.after === dataOf(query) ? steps : [];
}

// Returns the step, or null when update returns the answer as it was
function addStep(query, update) {
  const before = dataOf(query);
  const next = before === undefined ? before : update(before, query.queryKey);
  if (next === before) return null;
  const steps = stepsOf(query);
  const step = { update, before, after: queryClient.setQueryData(query.queryKey, next) };
  history.set(query, [...steps, step]);
  return step;
}

// Leaves one step out and does the later ones once more
function takeBack(query, step) {
  const steps = stepsOf(query);
  const place = steps.indexOf(step);
  if (place < 0) return;
  const later = steps.slice(place + 1);
  const left = [...steps.slice(0, place), ...later];
  const data = later.reduce((before, other) => {
    other.before = before;
    return other.update(before, query.queryKey);
  }, step.before);
  const after = queryClient.setQueryData(query.queryKey, data);
  if (left.length > 0) left.at(-1).after = after;
  history.set(query, left);
}

// Runs update(data, key) on every kept answer whose key starts with `key`, and returns what takes the change back. An
// answer that update returns as it was is left alone. A request for a changed one that is on its way does not know the
// change and would undo it on screen, so it is stopped: the write that follows asks again (changes.js), and so does undo.
export function patch(key, update) {
  const changed = keptUnder(key).flatMap((query) => {
    const step = addStep(query, update);
    if (!step) return [];
    queryClient.cancelQueries({ queryKey: query.queryKey, exact: true });
    return [{ query, step }];
  });
  return function undo() {
    changed.forEach(({ query, step }) => {
      takeBack(query, step);
      queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true });
    });
  };
}

// One undo for several changes
export const joined = (...undos) => () => undos.forEach((undo) => undo());

let nextId = 0;
// The id of something until the API gives it one
export const temporaryId = () => `new-${++nextId}`;
export const isNew = ({ _id }) => _id.startsWith('new-');

const firstIds = new Map();
// For the key of a row or a card: it stays the same when the API gives a new thing its id, so it is not drawn from nothing again
export const stableKey = ({ _id }) => firstIds.get(_id) ?? _id;

export function nowCalled(temporary, id) {
  if (temporary !== id) firstIds.set(id, temporary);
}

// The API has answered: update(data) puts what it said into the kept answers. What is on screen has been asked for again by
// now (changes.js), and that request goes on; the rest still has to be asked for when its page opens.
export function keep(key, update) {
  keptUnder(key).forEach((query) => addStep(query, update));
  queryClient.invalidateQueries({ queryKey: key, refetchType: 'none' });
}

// What is kept is known to be wrong, and the new answer did not come: the page shows its error instead
export function forget(key) {
  queryClient.getQueryCache().find({ queryKey: key, exact: true })?.setState({ data: undefined });
}

// The item takes the place of the one with its id, or of the one it was shown as before it had an id
function put(list, item, shownAs = item._id) {
  const place = list.findIndex(({ _id }) => _id === shownAs || _id === item._id);
  return place < 0 ? [...list, item] : list.map((other, index) => (index === place ? item : other));
}

// Something of a kept list that is about to be saved: { show, send }, for save(send, show) of hooks/useSave.js.
// It is in the list at once, marked `saving`: it is locked, and what only the API can work out is not there yet. The answer
// then takes its place. Without show, the list waits for the answer. sort: the order of the list (order.js), when that is
// not the order in which things were added.
export function savedIn(key, item, request, sort = (list) => list) {
  const _id = item._id ?? temporaryId();
  return {
    show: () => patch(key, (list) => sort(put(list, { ...item, _id, saving: true }))),
    async send() {
      const saved = await request();
      nowCalled(_id, saved._id);
      keep(key, (list) => sort(put(list, saved, _id)));
      return saved;
    },
  };
}

// Changes one thing of a kept list, or takes it out
export const changeIn = (key, id, changes) =>
  patch(key, (list) => list.map((item) => (item._id === id ? { ...item, ...changes } : item)));
export const takeFrom = (key, id) => patch(key, (list) => list.filter((item) => item._id !== id));

// One page of a long list ({ items, meta }) without some of its items, which do not count in its total any more. It is the
// same object when none of them is on it.
export function pageWithout(page, isGone) {
  const items = page.items.filter(({ _id }) => !isGone(_id));
  const gone = page.items.length - items.length;
  if (gone === 0) return page;
  return { ...page, items, meta: page.meta && { ...page.meta, total: page.meta.total - gone } };
}

export const takeFromPages = (key, ...ids) => patch(key, (page) => pageWithout(page, (id) => ids.includes(id)));
