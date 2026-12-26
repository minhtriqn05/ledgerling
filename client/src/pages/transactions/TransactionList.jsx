import { useTranslation } from 'react-i18next';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import SelectionBox from './SelectionBox.jsx';
import TransactionPhoneRow from './TransactionPhoneRow.jsx';
import TransactionTableRow from './TransactionTableRow.jsx';
import styles from './TransactionList.module.css';

// The "select all" box: checked when every row is selected, "mixed" (a dash) when only some are.
function SelectAll({ transactions, selectedIds, onChange }) {
  const { t } = useTranslation();
  const count = transactions.filter((transaction) => selectedIds.has(transaction._id)).length;
  const all = count > 0 && count === transactions.length;

  return <SelectionBox label={t('transactions.selectAllOnPage')} checked={all} mixed={count > 0 && !all} onChange={onChange} />;
}

// The month's transactions: a table of rounded rows, or a simple list where the table has no room, as on phones (see the css).
// A click on a row (or a tap on the phone list) calls onOpen(transaction), which opens the details drawer.
// onTagClick(tag) is called when a tag chip is clicked.
// Selection (bulk actions) is on when onToggle is given: selectedIds is a Set of transaction ids,
// onToggle(id) flips one row and onToggleAll(checked) selects or clears every row shown.
// A debt transaction has the "Vay nợ" label and the person in its title; a savings line shows "Tiết kiệm" as its
// category and has no edit button. The sign follows the money of the wallet.
export default function TransactionList({
  transactions,
  onOpen,
  onEdit,
  onDelete,
  onTagClick,
  selectedIds = new Set(),
  onToggle,
  onToggleAll,
}) {
  const { t } = useTranslation();
  const selectAll = onToggle && <SelectAll transactions={transactions} selectedIds={selectedIds} onChange={onToggleAll} />;
  // What a row gets in both layouts
  const rowProps = (transaction, index) => ({
    transaction,
    index,
    selected: selectedIds.has(transaction._id),
    onOpen,
    onTagClick,
    onToggle,
  });

  return (
    <div className={styles.list}>
      <div className={styles.tableWrap}>
        <table className={`${styles.table} ${selectAll ? styles.selectable : ''}`}>
          <thead>
            <tr>
              {selectAll && <th>{selectAll}</th>}
              <th>{t('common.note')}</th>
              <th>{t('common.category')}</th>
              <th>{t('common.date')}</th>
              <th>{t('common.tags')}</th>
              <th className={styles.alignRight}>{t('common.amount')}</th>
              <th className={styles.alignRight}>
                <SrOnly>{t('common.actions')}</SrOnly>
              </th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((transaction, index) => (
              <TransactionTableRow key={transaction._id} {...rowProps(transaction, index)} onEdit={onEdit} onDelete={onDelete} />
            ))}
          </tbody>
        </table>
      </div>

      <div className={styles.phoneList}>
        {selectAll && (
          <label className={styles.selectAll}>
            {selectAll}
            <span>{t('transactions.selectAll')}</span>
          </label>
        )}
        <ul className={styles.phoneItems}>
          {transactions.map((transaction, index) => (
            <TransactionPhoneRow key={transaction._id} {...rowProps(transaction, index)} />
          ))}
        </ul>
      </div>
    </div>
  );
}
