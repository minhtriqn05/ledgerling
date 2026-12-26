import type { RefObject } from 'react';
import type { Transaction } from '../../api/types.ts';
import type { Shown } from '../../data/patch.ts';
import { useHotkeys } from '../../hooks/useHotkeys.ts';
import { isSavingLine } from '../../utils/transactionKinds.ts';
import type { RowActions } from './rowActions.ts';
import { quickFieldsOf } from './useQuickEdit.ts';

const ROW = '[data-id]';

// The keys of the list: J and K go to the next and the last row, E changes it, F2 changes its note where it stands, X ticks
// it (with Shift everything from the last ticked one), Delete deletes it. The row is the one that has the focus, so Enter
// opens it like any button, and a screen reader says where somebody is.
export function useRowKeys(listRef: RefObject<HTMLElement | null>, rows: Shown<Transaction>[], actions: Omit<RowActions, 'onMenu' | 'onTagClick'>) {
  const elements = () => [...(listRef.current?.querySelectorAll<HTMLElement>(ROW) ?? [])];
  const focused = () => document.activeElement?.closest<HTMLElement>(ROW) ?? null;

  function goTo(row: HTMLElement | undefined) {
    const button = row?.querySelector<HTMLElement>('[data-row-button]');
    button?.focus({ preventScroll: true });
    // Not under the name of the day, nor under the bar of a phone: scroll-margin in the stylesheet
    row?.scrollIntoView?.({ block: 'nearest' });
  }

  function move(delta: number) {
    const all = elements();
    const row = focused();
    goTo(row ? all[all.indexOf(row) + delta] : all[0]);
  }

  // Runs with the transaction that has the focus; one that is being saved is locked
  function withRow(run: (transaction: Transaction) => void) {
    const transaction = rows.find(({ _id }) => _id === focused()?.dataset.id);
    if (transaction && !transaction.saving) run(transaction);
  }

  function remove(transaction: Transaction) {
    const all = elements();
    const next = all.indexOf(focused()!) + 1;
    // The focus does not fall to the top of the page together with the row
    goTo(all[next] ?? all[next - 2]);
    actions.onDelete(transaction);
  }

  useHotkeys({
    j: () => move(1),
    k: () => move(-1),
    e: () => withRow((transaction) => !isSavingLine(transaction) && actions.onEdit(transaction)),
    f2: () => withRow((transaction) => quickFieldsOf(transaction).includes('note') && actions.onQuickField(transaction, 'note')),
    x: (event) => withRow(({ _id }) => actions.onToggle?.(_id, event.shiftKey)),
    delete: () => withRow(remove),
  });
}
