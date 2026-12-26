import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { useJustAdded } from '../../hooks/useJustAdded.js';
import { formatDateDMY } from '../../utils/format.js';
import { lockedWhile } from '../../utils/locked.js';
import { categoryName, isSavingLine, transactionTitle } from '../../utils/transactionKinds.js';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import IconButton from '../../components/IconButton/IconButton.jsx';
import SelectionBox from './SelectionBox.jsx';
import TagChips from './TagChips.jsx';
import TransactionAmount from './TransactionAmount.jsx';
import TransactionLabels from './TransactionLabels.jsx';
import styles from './TransactionTableRow.module.css';

// A savings line has no edit button: it is deleted and added again
function RowActions({ transaction, title, onEdit, onDelete }) {
  const { t } = useTranslation();
  return (
    <span className={styles.actions}>
      {!isSavingLine(transaction) && (
        <IconButton needsNetwork icon="edit" label={t('common.editName', { name: title })} onClick={() => onEdit(transaction)} />
      )}
      <IconButton needsNetwork icon="trash" danger label={t('common.deleteName', { name: title })} onClick={() => onDelete(transaction)} />
    </span>
  );
}

// One transaction of the table; TransactionList explains the props. It is locked while it is being saved (data/patch.js).
function TransactionTableRow({ transaction, selected, onOpen, onEdit, onDelete, onTagClick, onToggle }) {
  const { t } = useTranslation();
  const justAdded = useJustAdded(transaction);
  const { _id, note, debt, category, date, tags, saving } = transaction;
  const title = transactionTitle(t, transaction);

  function handleClick(event) {
    // Buttons, tag chips and checkboxes in the row do their own thing
    if (!event.target.closest('button, input, a, label')) onOpen(transaction);
  }

  return (
    <tr
      className={`${styles.row} ${selected ? styles.selected : ''}`}
      data-testid="transaction-row"
      data-fresh={justAdded || undefined}
      {...lockedWhile(saving)}
      onClick={handleClick}
    >
      {onToggle && (
        <td>
          <SelectionBox label={t('common.selectName', { name: title })} checked={selected} onChange={() => onToggle(_id)} />
        </td>
      )}
      {/* The note is a real button too, so the details also open from the keyboard */}
      <td className={styles.note}>
        <span className={styles.noteCell}>
          <CategoryMark category={category} size="lg" />
          <button
            type="button"
            className={styles.noteButton}
            aria-label={t('transactions.openDetails', { name: title })}
            onClick={() => onOpen(transaction)}
          >
            {note || (debt ? title : <span className={styles.muted}>—</span>)}
          </button>
        </span>
      </td>
      <td>
        <span className={styles.chip} style={{ '--tone': category.color }}>
          <i className={styles.chipDot} aria-hidden="true" />
          {categoryName(t, transaction)}
        </span>
        <TransactionLabels transaction={transaction} />
      </td>
      <td className={styles.muted}>{formatDateDMY(date)}</td>
      <td>
        <TagChips tags={tags} onTagClick={onTagClick} />
      </td>
      <TransactionAmount as="td" className={styles.alignRight} transaction={transaction} />
      <td className={styles.alignRight}>
        <RowActions transaction={transaction} title={title} onEdit={onEdit} onDelete={onDelete} />
      </td>
    </tr>
  );
}

export default memo(TransactionTableRow);
