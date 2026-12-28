import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, MetaOf, Transaction } from '../../api/types.ts';
import { stableKey, type Shown } from '../../data/patch.ts';
import DayGroup from './DayGroup.tsx';
import RowMenu, { type OpenMenu } from './RowMenu.tsx';
import type { RowActions } from './rowActions.ts';
import { groupByDay } from './transactionDays.ts';
import TransactionRow from './TransactionRow.tsx';
import { useQuickEdit, type QuickField } from './useQuickEdit.ts';
import { useRowKeys } from './useRowKeys.ts';

const NONE = new Set<string>();

interface TransactionListProps extends Omit<RowActions, 'onMenu' | 'onQuickField' | 'onQuickEdit'> {
  transactions: Shown<Transaction>[];
  month: string;
  sort?: string;
  days?: MetaOf<'GET /transactions'>['days'];
  categories?: Category[];
  selectedIds?: Set<string>;
  selecting?: boolean;
}

// The transactions as a book: one line each, next to the day they belong to (sorted by amount there are no days).
// A press on a row calls onOpen(transaction), which shows its details. The note, the amount and the category can be changed in the row
// (useQuickEdit.ts), with a double click or its menu.
// selecting: every row has a box and a press ticks it. selectedIds is a Set of transaction ids, onToggle(id, range) flips one row or
// all up to it; holding a finger on a row, a click with Shift or the X key begin with it.
// month: the one of the page; a day of another month says which one it is of.
export default function TransactionList(props: TransactionListProps) {
  const { transactions, month, sort = '-date', days, categories = [], selectedIds = NONE, selecting = false } = props;
  const { onOpen, onEdit, onDelete, onTagClick, onToggle } = props;
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<OpenMenu | null>(null);
  const [editing, setEditing] = useState<{ id: string; field: QuickField } | null>(null);
  const onQuickEdit = useQuickEdit();
  const onMenu = useCallback<RowActions['onMenu']>((transaction, place) => setMenu({ transaction, place }), []);

  function onQuickField(transaction: Transaction, field: QuickField | null) {
    const { _id } = transaction;
    if (field !== 'category') return setEditing(field && { id: _id, field });
    const row = ref.current!.querySelector<HTMLElement>(`[data-id="${_id}"]`);
    if (row) setMenu({ transaction, place: row.querySelector<HTMLElement>('[data-row-button]') ?? row, choosing: 'category' });
  }

  const actions = { onOpen, onEdit, onDelete, onToggle, onQuickField, onQuickEdit };
  useRowKeys(ref, transactions, actions);

  return (
    <div ref={ref} role="region" aria-label={t('nav.transactions')}>
      {groupByDay(transactions, sort, days).map(({ day, spent, rows }) => (
        <DayGroup key={day} day={day} month={month} spent={spent}>
          {rows.map((transaction) => (
            <TransactionRow
              key={stableKey(transaction)}
              transaction={transaction}
              selected={selectedIds.has(transaction._id)}
              selecting={selecting}
              showDate={day === null}
              field={editing?.id === transaction._id ? editing.field : null}
              onTagClick={onTagClick}
              onMenu={onMenu}
              {...actions}
            />
          ))}
        </DayGroup>
      ))}
      <RowMenu menu={menu} categories={categories} onClose={() => setMenu(null)} {...actions} />
    </div>
  );
}
