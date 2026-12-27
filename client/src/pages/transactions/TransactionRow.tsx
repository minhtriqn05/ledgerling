import { memo, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Row } from '../../outbox/entry.ts';
import { useJustAdded } from '../../hooks/useJustAdded.ts';
import { formatDayMonth } from '../../utils/format.ts';
import { lockedWhile } from '../../utils/locked.ts';
import { categoryName, isSavingLine, transactionTitle } from '../../utils/transactionKinds.ts';
import { atPoint } from '../../components/ActionMenu/ActionMenu.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import type { RowActions } from './rowActions.ts';
import { RowAmount, RowNote } from './RowFields.tsx';
import SelectionBox from './SelectionBox.tsx';
import SwipeBack from './SwipeBack.tsx';
import TagChips from './TagChips.tsx';
import TransactionLabels from './TransactionLabels.tsx';
import WaitingLabel from './WaitingLabel.tsx';
import type { QuickField } from './useQuickEdit.ts';
import { useRowGestures } from './useRowGestures.ts';
import styles from './TransactionRow.module.css';

interface TransactionRowProps extends RowActions {
  transaction: Row;
  selected: boolean;
  open: boolean; // its details stand beside the list
  showDate: boolean;
  field: QuickField | null; // what is being changed in the row
}

type ButtonsProps = Pick<TransactionRowProps, 'transaction' | 'onEdit' | 'onDelete' | 'onMenu'> & { title: string };

// A savings line has no edit button: it is deleted and added again
function RowButtons({ transaction, title, onEdit, onDelete, onMenu }: ButtonsProps) {
  const { t } = useTranslation();
  const isPayment = transaction.type === 'debt';
  return (
    <span className={styles.buttons}>
      {!isSavingLine(transaction) && (
        <IconButton needsNetwork={isPayment} icon="edit" label={t('common.editName', { name: title })} onClick={() => onEdit(transaction)} />
      )}
      <IconButton needsNetwork={isPayment} icon="trash" danger label={t('common.deleteName', { name: title })} onClick={() => onDelete(transaction)} />
      <IconButton
        icon="more"
        aria-haspopup="menu"
        label={t('common.moreFor', { name: title })}
        onClick={(event) => onMenu(transaction, event.currentTarget)}
      />
    </span>
  );
}

// One transaction of the list; TransactionList explains the props. It is locked while it is being saved (data/patch.ts).
function TransactionRow(props: TransactionRowProps) {
  const { transaction, selected, open, showDate, field, onOpen, onEdit, onDelete, onTagClick, onToggle, onMenu, onQuickField, onQuickEdit } = props;
  const { t } = useTranslation();
  const justAdded = useJustAdded(transaction);
  const { _id, category, date, tags, saving, waiting } = transaction;
  const title = transactionTitle(t, transaction);
  const cell = { transaction, title, onQuickField, onQuickEdit };
  const { swiping, handlers } = useRowGestures({
    onSwipe: { left: () => onDelete(transaction), right: isSavingLine(transaction) ? undefined : () => onEdit(transaction) },
    onLongPress: onToggle && (() => onToggle(_id)),
  });

  function handleClick(event: MouseEvent<HTMLElement>) {
    // Buttons, tag chips and checkboxes in the row do their own thing. A click always lands on an element.
    if ((event.target as Element).closest('button, input, a, label')) return;
    if (event.shiftKey) onToggle?.(_id, true);
    else onOpen(transaction, event.currentTarget.querySelector('[data-hue]'));
  }

  function handleContextMenu(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    // Holding a finger on the row selects it, and Android sends this as well
    if ((event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch') onMenu(transaction, atPoint(event.clientX, event.clientY));
  }

  return (
    <li className={styles.item} data-testid="transaction-row" data-id={_id} data-fresh={justAdded || undefined} {...lockedWhile(saving)}>
      {swiping && <SwipeBack side={swiping} />}
      <div
        className={`${styles.row} ${selected ? styles.selected : ''}`}
        data-open={open || undefined}
        data-swiping={swiping ?? undefined}
        {...handlers}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
      >
        {onToggle && !waiting && (
          <span className={styles.check}>
            <SelectionBox label={t('common.selectName', { name: title })} checked={selected} onChange={(_, range) => onToggle(_id, range)} />
          </span>
        )}
        <CategoryMark category={category} size="lg" />
        <RowNote {...cell} editing={field === 'note'} onOpen={onOpen} />
        <span className={styles.about}>
          <span className={styles.category}>
            {categoryName(t, transaction)}
            {showDate && ` · ${formatDayMonth(date)}`}
          </span>
          <TransactionLabels transaction={transaction} />
          <WaitingLabel waiting={waiting} />
        </span>
        {tags?.length > 0 && <TagChips tags={tags} onTagClick={onTagClick} className={styles.tags} />}
        <RowAmount {...cell} editing={field === 'amount'} />
        <RowButtons transaction={transaction} title={title} onEdit={onEdit} onDelete={onDelete} onMenu={onMenu} />
      </div>
    </li>
  );
}

export default memo(TransactionRow);
