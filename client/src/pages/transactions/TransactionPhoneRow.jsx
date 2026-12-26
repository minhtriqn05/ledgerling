import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { useJustAdded } from '../../hooks/useJustAdded.js';
import { formatDayMonth } from '../../utils/format.js';
import { lockedWhile } from '../../utils/locked.js';
import { categoryName, transactionTitle } from '../../utils/transactionKinds.js';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import SelectionBox from './SelectionBox.jsx';
import TagChips from './TagChips.jsx';
import TransactionAmount from './TransactionAmount.jsx';
import TransactionLabels from './TransactionLabels.jsx';
import styles from './TransactionPhoneRow.module.css';

// One transaction of the phone list; TransactionList explains the props. It is locked while it is being saved (data/patch.js).
function TransactionPhoneRow({ transaction, selected, onOpen, onTagClick, onToggle }) {
  const { t } = useTranslation();
  const justAdded = useJustAdded(transaction);
  const { _id, category, date, tags, saving } = transaction;
  const title = transactionTitle(t, transaction);

  return (
    <li
      className={`${styles.card} ${selected ? styles.selected : ''}`}
      data-fresh={justAdded || undefined}
      {...lockedWhile(saving)}
    >
      <div className={styles.row}>
        {onToggle && <SelectionBox label={t('common.selectName', { name: title })} checked={selected} onChange={() => onToggle(_id)} />}
        <button type="button" className={styles.open} onClick={() => onOpen(transaction)}>
          <CategoryMark category={category} size="lg" />
          <strong className={styles.title}>{title}</strong>
          <TransactionAmount transaction={transaction} />
          <span className={styles.about}>
            {categoryName(t, transaction)} · {formatDayMonth(date)}
            <TransactionLabels transaction={transaction} />
          </span>
        </button>
      </div>
      {/* Outside the row button: a button cannot hold other buttons */}
      {tags?.length > 0 && (
        <TagChips tags={tags} onTagClick={onTagClick} className={`${styles.tags} ${onToggle ? styles.afterCheckbox : ''}`} />
      )}
    </li>
  );
}

export default memo(TransactionPhoneRow);
