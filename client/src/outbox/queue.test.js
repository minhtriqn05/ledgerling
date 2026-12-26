import { describe, expect, it } from 'vitest';
import { makeEntry } from './entry.ts';
import { changed, confirmed, countWaiting, isDone, needDecision, nextOf, released, tidied, without } from './queue.ts';

const food = { _id: 'c1', name: 'Food' };
const cash = { _id: 'w1', name: 'Cash' };
const row = (_id, more) => ({ _id, type: 'expense', category: food, wallet: cash, amount: 1000, note: '', tags: [], date: '2026-12-20T05:00:00.000Z', ...more });
const entry = (kind, fields, more) => ({ ...makeEntry('u1', { kind, ...fields }), ...more });
const create = (id, more) => entry('create', { after: row(id), body: { categoryId: 'c1', amount: 1000 } }, more);
const update = (id, amount, more) =>
  entry('update', { before: row(id), after: row(id, { amount }), body: { amount }, version: 3 }, more);
const remove = (id, more) => entry('delete', { before: row(id) }, more);
const kinds = (entries) => entries.map(({ kind, transactionId }) => `${kind} ${transactionId}`);

describe('tidied', () => {
  it('puts an edit into the new transaction that was not sent yet', () => {
    const [only, ...rest] = tidied([create('new-1'), update('new-1', 5000)]);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ kind: 'create', after: { amount: 5000 }, body: { categoryId: 'c1', amount: 5000 } });
  });

  it('forgets what was added and deleted again', () => {
    expect(tidied([create('new-1'), create('new-2'), remove('new-1')]).map(({ transactionId }) => transactionId)).toEqual(['new-2']);
  });

  it('makes one of two edits, from the first version to the last values', () => {
    const [only] = tidied([update('t1', 2000), { ...update('t1', 3000), version: undefined }]);
    expect(only).toMatchObject({ before: { amount: 1000 }, after: { amount: 3000 }, body: { amount: 3000 }, version: 3 });
  });

  it('deletes what was edited before, as it was before the edit', () => {
    const tidy = tidied([update('t1', 2000), remove('t1')]);
    expect(kinds(tidy)).toEqual(['delete t1']);
    expect(tidy[0].before.amount).toBe(1000);
  });

  it('touches nothing the API may have heard of, and no deletion that can be undone', () => {
    expect(tidied([create('new-1', { tried: true }), update('new-1', 5000)])).toHaveLength(2);
    expect(tidied([create('new-1', { state: 'sending' }), remove('new-1')])).toHaveLength(2);
    expect(tidied([create('new-1'), remove('new-1', { state: 'held' })])).toHaveLength(2);
  });
});

describe('nextOf', () => {
  it('keeps the order, and lets a refused change hold back only its own transaction', () => {
    const [refused, later, other] = [update('t1', 1, { state: 'refused' }), update('t1', 2), update('t2', 3)];
    expect(nextOf([refused, later, other])).toBe(other);
    expect(nextOf([later, other])).toBe(later);
    expect(nextOf([refused, later])).toBeUndefined();
  });
});

describe('released', () => {
  it('lets a deletion go when the time to undo is up', () => {
    const held = remove('t1', { state: 'held', due: 5000 });
    expect(released([held], 4999)[0].state).toBe('held');
    expect(released([held], 5000)[0].state).toBe('waiting');
  });
});

describe('confirmed', () => {
  it('gives the new transaction its id, also in the changes that came after it', () => {
    const [first, second] = [create('new-1', { state: 'sending' }), update('new-1', 5000)];
    const saved = row('t9', { version: 0 });
    const [sent, waiting] = confirmed([first, second], first.id, saved, 77);
    expect(sent).toMatchObject({ state: 'sent', sentAt: 77, transactionId: 't9', after: saved });
    expect(waiting).toMatchObject({ state: 'waiting', transactionId: 't9', before: { _id: 't9' }, after: { _id: 't9', amount: 5000 }, version: 0 });
  });

  it('asks before it writes over what another device made of a new one whose first answer was lost', () => {
    const first = create('new-1', { state: 'sending', tried: true });
    const [, waiting] = confirmed([first, update('new-1', 5000)], first.id, row('t9', { amount: 50, version: 1 }), 77);
    expect(waiting).toMatchObject({ transactionId: 't9', version: 0 });
  });

  it('leaves other transactions alone', () => {
    const other = update('t2', 5);
    const first = remove('t1');
    expect(confirmed([first, other], first.id, null, 1)[1]).toBe(other);
  });
});

describe('isDone', () => {
  it('knows its own edit again when only the answer was lost', () => {
    const edit = update('t1', 5000);
    expect(isDone(edit, row('t1', { amount: 5000 }))).toBe(true);
    expect(isDone(edit, row('t1', { amount: 7000 }))).toBe(false);
    expect(isDone(edit, null)).toBe(false);
  });

  it('compares a day whatever way it is written, and the tags by what they are', () => {
    const edit = entry('update', { before: row('t1'), after: row('t1'), body: { date: '2026-12-20T12:00:00.000+07:00', tags: ['a'] } });
    expect(isDone(edit, row('t1', { tags: ['a'] }))).toBe(true);
    expect(isDone(edit, row('t1', { tags: ['b'] }))).toBe(false);
  });

  it('is content when what was to be deleted is gone', () => {
    expect(isDone(remove('t1'), null)).toBe(true);
    expect(isDone(remove('t1'), row('t1'))).toBe(false);
  });
});

it('counts what is not sent, and names what the person has to decide', () => {
  const list = [create('new-1', { late: true }), create('new-2', { state: 'sending', late: true }), create('t3', { state: 'sent' }), update('t4', 1, { state: 'conflict' })];
  expect(countWaiting(list)).toBe(2);
  // Its form still waits for the answer
  expect(countWaiting([create('new-1')])).toBe(0);
  expect(needDecision(list)).toEqual([list[3]]);
  expect(without(list, list[0].id)).toHaveLength(3);
  expect(changed(list, list[0].id, { tried: true })[0].tried).toBe(true);
});
