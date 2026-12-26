import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { stableKey } from '../../data/patch.js';
import { useWiderThan } from '../../hooks/useWiderThan.js';
import SrOnly from '../../components/SrOnly/SrOnly.jsx';
import SelectionBox from './SelectionBox.jsx';
import TransactionPhoneRow from './TransactionPhoneRow.jsx';
import TransactionTableRow from './TransactionTableRow.jsx';
import styles from './TransactionList.module.css';

// With less room than this the other columns squeeze the note (the text people read first) down to its icon, so the cards
// show instead: on a phone, and on a tablet or a small laptop next to the sidebar.
export const TABLE_WIDTH = 860;

// The "select all" box: checked when every row that can be is selected, "mixed" (a dash) when only some are.
function SelectAll({ transactions, selectedIds, onChange }) {
  const { t } = useTranslation();
  const count = transactions.filter((transaction) => selectedIds.has(transaction._id)).length;
  const all = count > 0 && count === transactions.filter((transaction) => !transaction.saving).length;

  return <SelectionBox label={t('transactions.selectAllOnPage')} checked={all} mixed={count > 0 && !all} onChange={onChange} />;
}

function Table({ selectAll, children }) {
  const { t } = useTranslation();
  return (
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
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

function PhoneList({ selectAll, children }) {
  const { t } = useTranslation();
  return (
    <>
      {selectAll && (
        <label className={styles.selectAll}>
          {selectAll}
          <span>{t('transactions.selectAll')}</span>
        </label>
      )}
      <ul className={styles.phoneItems}>{children}</ul>
    </>
  );
}

const NONE = new Set();

// The month's transactions: a table of rounded rows, or a simple list where the table has no room, as on phones.
// A click on a row (or a tap on the phone list) calls onOpen(transaction), which opens the details drawer.
// onTagClick(tag) is called when a tag chip is clicked.
// Selection (bulk actions) is on when onToggle is given: selectedIds is a Set of transaction ids,
// onToggle(id) flips one row and onToggleAll(checked) selects or clears every row shown.
// A debt transaction has the "Vay nợ" label and the person in its title; a savings line shows "Tiết kiệm" as its
// category and has no edit button. The sign follows the money of the wallet.
export default function TransactionList({ transactions, selectedIds = NONE, onToggleAll, ...actions }) {
  const ref = useRef(null);
  const wide = useWiderThan(ref, TABLE_WIDTH);
  const Layout = wide ? Table : PhoneList;
  const Row = wide ? TransactionTableRow : TransactionPhoneRow;
  const selectAll = actions.onToggle && (
    <SelectAll transactions={transactions} selectedIds={selectedIds} onChange={onToggleAll} />
  );

  return (
    <div ref={ref}>
      {wide !== null && (
        <Layout selectAll={selectAll}>
          {transactions.map((transaction) => (
            <Row key={stableKey(transaction)} transaction={transaction} selected={selectedIds.has(transaction._id)} {...actions} />
          ))}
        </Layout>
      )}
    </div>
  );
}
