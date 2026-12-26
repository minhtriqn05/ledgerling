import { useTranslation } from 'react-i18next';
import { formatDayMonth } from '../../utils/format.js';
import { categoryName, transactionTitle } from '../../utils/transactionKinds.js';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Reveal from '../../components/Motion/Reveal.jsx';
import SelectionBox from './SelectionBox.jsx';
import TagChips from './TagChips.jsx';
import TransactionAmount from './TransactionAmount.jsx';
import TransactionLabels from './TransactionLabels.jsx';
import styles from './TransactionPhoneRow.module.css';

// One transaction of the phone list; TransactionList explains the props. index: its place in the list.
export default function TransactionPhoneRow({ transaction, index, selected, onOpen, onTagClick, onToggle }) {
  const { t } = useTranslation();
  const { _id, category, date, tags } = transaction;
  const title = transactionTitle(t, transaction);

  return (
    <Reveal as="li" index={index} className={`${styles.card} ${selected ? styles.selected : ''}`}>
      <div className={styles.row}>
        {onToggle && <SelectionBox label={t('common.selectName', { name: title })} checked={selected} onChange={() => onToggle(_id)} />}
        <button type="button" className={styles.open} onClick={() => onOpen(transaction)}>
          <CategoryMark category={category} size="lg" />
          <span className={styles.text}>
            <strong>{title}</strong>
            <span>
              {categoryName(t, transaction)} · {formatDayMonth(date)}
              <TransactionLabels transaction={transaction} />
            </span>
          </span>
          <TransactionAmount transaction={transaction} />
        </button>
      </div>
      {/* Outside the row button: a button cannot hold other buttons */}
      {tags?.length > 0 && (
        <TagChips tags={tags} onTagClick={onTagClick} className={`${styles.tags} ${onToggle ? styles.afterCheckbox : ''}`} />
      )}
    </Reveal>
  );
}
