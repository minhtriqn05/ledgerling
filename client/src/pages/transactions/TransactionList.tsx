import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, MetaOf, Transaction } from '../../api/types.ts';
import { stableKey, type Shown } from '../../data/patch.ts';
import DayGroup from './DayGroup.tsx';
import RowMenu, { type OpenMenu } from './RowMenu.tsx';
import SelectionTools from './SelectionTools.tsx';
import { groupByDay } from './transactionDays.ts';
import type { RowActions } from './rowActions.ts';
import TransactionRow from './TransactionRow.tsx';
import { useQuickEdit, type QuickField } from './useQuickEdit.ts';
import { useRowKeys } from './useRowKeys.ts';
import styles from './TransactionList.module.css';

const NONE = new Set<string>();

interface TransactionListProps extends Omit<RowActions, 'onMenu' | 'onQuickField' | 'onQuickEdit'> {
  transactions: Shown<Transaction>[];
  sort?: string;
  days?: MetaOf<'GET /transactions'>['days'];
  categories?: Category[];
  openId?: string;
  selectedIds?: Set<string>;
  selecting?: boolean;
  onSelecting?: (on: boolean) => void;
  onToggleAll?: (checked: boolean) => void;
}

// The transactions as a book: one line each, under the name of their day (sorted by amount there are no days).
// A click on a row calls onOpen(transaction), which shows its details; openId is the one whose details are beside the list.
// The note, the amount and the category can be changed in the row (useQuickEdit.ts), with a double click or the menu.
// Selection (bulk actions) is on when onToggle is given: selectedIds is a Set of transaction ids, onToggle(id, range) flips
// one row or all up to it, onToggleAll(checked) selects or clears every row shown. A phone shows the boxes while selecting.
// A debt transaction has the "Vay nợ" label and the person in its title; a savings line shows "Tiết kiệm" as its
// category and has no edit button. The sign follows the money of the wallet.
export default function TransactionList(props: TransactionListProps) {
  const { transactions, sort = '-date', days, categories = [], openId, selectedIds = NONE, selecting = false } = props;
  const { onSelecting, onToggleAll, onOpen, onEdit, onDelete, onTagClick, onToggle } = props;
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
    <div ref={ref} className={styles.list} data-selecting={selecting || undefined} role="region" aria-label={t('nav.transactions')}>
      {onToggle && <SelectionTools rows={transactions} selectedIds={selectedIds} selecting={selecting} onSelecting={onSelecting} onToggleAll={onToggleAll} />}
      {groupByDay(transactions, sort, days).map(({ day, net, rows }) => (
        <DayGroup key={day} day={day} net={net}>
          {rows.map((transaction) => (
            <TransactionRow
              key={stableKey(transaction)}
              transaction={transaction}
              selected={selectedIds.has(transaction._id)}
              open={openId === transaction._id}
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
