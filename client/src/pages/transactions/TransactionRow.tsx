import { memo, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Row } from '../../outbox/entry.ts';
import { useJustAdded } from '../../hooks/useJustAdded.ts';
import { isSettled, lockedWhile } from '../../utils/locked.ts';
import { isSavingLine } from '../../utils/transactionKinds.ts';
import { transactionTitle } from '../../utils/transactionNames.ts';
import { atPoint } from '../../components/ActionMenu/ActionMenu.tsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.tsx';
import IconButton from '../../components/IconButton/IconButton.tsx';
import LineText from '../../components/TransactionLine/LineText.tsx';
import lineStyles from '../../components/TransactionLine/TransactionLine.module.css';
import type { RowActions } from './rowActions.ts';
import { RowAmount, RowNote } from './RowFields.tsx';
import SelectionBox from './SelectionBox.tsx';
import SwipeBack from './SwipeBack.tsx';
import TagButtons from './TagButtons.tsx';
import type { QuickField } from './useQuickEdit.ts';
import { useRowGestures } from './useRowGestures.ts';
import styles from './TransactionRow.module.css';

interface TransactionRowProps extends RowActions {
  transaction: Row;
  selected: boolean;
  selecting: boolean; // a press ticks the row instead of opening it
  showDate: boolean;
  field: QuickField | null; // what is being changed in the row
}

// One transaction of the list; TransactionList explains the props. It is locked while it is being saved (data/patch.ts).
function TransactionRow(props: TransactionRowProps) {
  const { transaction, selected, selecting, showDate, field, onOpen, onEdit, onDelete, onTagClick, onToggle, onMenu, onQuickField, onQuickEdit } = props;
  const { t } = useTranslation();
  const justAdded = useJustAdded(transaction);
  const { _id, category, tags, saving } = transaction;
  const title = transactionTitle(t, transaction);
  const press = () => (selecting ? isSettled(transaction) && onToggle(_id) : onOpen(transaction));
  const cell = { transaction, title, onQuickField, onQuickEdit };
  const { swiping, handlers } = useRowGestures({
    onSwipe: { left: () => onDelete(transaction), right: isSavingLine(transaction) ? undefined : () => onEdit(transaction) },
    onLongPress: () => onToggle(_id),
  });

  function handleClick(event: MouseEvent<HTMLElement>) {
    // The buttons and the tags of the row do their own thing. A click always lands on an element.
    if ((event.target as Element).closest('button, input, a, label')) return;
    if (event.shiftKey) onToggle(_id, true);
    else press();
  }

  function handleContextMenu(event: MouseEvent<HTMLElement>) {
    event.preventDefault();
    // Holding a finger on the row selects it, and Android sends this as well
    if ((event.nativeEvent as globalThis.PointerEvent).pointerType !== 'touch') onMenu(transaction, atPoint(event.clientX, event.clientY));
  }

  return (
    <li className={styles.item} data-testid="transaction-row" data-id={_id} {...lockedWhile(saving)}>
      {swiping && <SwipeBack side={swiping} />}
      <div
        className={`${lineStyles.line} ${styles.row} ${selected ? styles.selected : ''}`}
        data-fresh={justAdded || undefined}
        data-swiping={swiping ?? undefined}
        {...handlers}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
      >
        {selecting && isSettled(transaction) && (
          <SelectionBox label={t('common.selectName', { name: title })} checked={selected} onChange={(range) => onToggle(_id, range)} />
        )}
        <CategoryMark category={category} />
        <span className={lineStyles.words}>
          <RowNote {...cell} editing={field === 'note'} onPress={press} />
          <LineText transaction={transaction} showDate={showDate} tags={<TagButtons tags={tags} onTagClick={onTagClick} />} />
        </span>
        <RowAmount {...cell} editing={field === 'amount'} />
        {!selecting && (
          <span className={styles.more}>
            <IconButton icon="more" aria-haspopup="menu" label={t('common.moreFor', { name: title })} onClick={(event) => onMenu(transaction, event.currentTarget)} />
          </span>
        )}
      </div>
    </li>
  );
}

export default memo(TransactionRow);
