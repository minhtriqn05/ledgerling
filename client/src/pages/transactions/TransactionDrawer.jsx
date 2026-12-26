import { useTranslation } from 'react-i18next';
import { amountTone, formatTransactionAmount, isSavingLine, transactionTitle } from '../../utils/transactionKinds.js';
import BackButton from '../../components/BackButton/BackButton.jsx';
import Breadcrumbs from '../../components/Breadcrumbs/Breadcrumbs.jsx';
import Button from '../../components/Button/Button.jsx';
import CategoryMark from '../../components/CategoryMark/CategoryMark.jsx';
import Drawer from '../../components/Drawer/Drawer.jsx';
import TransactionFacts from './TransactionFacts.jsx';
import styles from './TransactionDrawer.module.css';

// The details of one transaction, opened by a click on its row. onEdit and onDelete do what the row buttons do.
// A savings line cannot be edited, so it has no Edit button; a note says what Delete does with its money.
// Edit gets the focus when the drawer opens, never Delete: without Edit it is the first button of the drawer, "Back", so a
// second Enter deletes nothing.
export default function TransactionDrawer({ transaction, onEdit, onDelete, onClose }) {
  const { t } = useTranslation();
  const saving = isSavingLine(transaction);

  return (
    <Drawer
      title={t('transactions.details')}
      onClose={onClose}
      above={
        <div className={styles.above}>
          <BackButton onClick={onClose} />
          <Breadcrumbs />
        </div>
      }
    >
      <div className={styles.hero} data-hue={amountTone(transaction)}>
        <CategoryMark category={transaction.category} size="lg" />
        <strong className={styles.amount}>{formatTransactionAmount(transaction)}</strong>
        <span className={styles.heroNote}>{transactionTitle(t, transaction)}</span>
      </div>

      <TransactionFacts transaction={transaction} />

      {saving && <p className={styles.lockedNote}>{t(`transactions.savingLocked.${transaction.amount < 0 ? 'withdrawal' : 'deposit'}`)}</p>}

      <div className={styles.actions}>
        {!saving && (
          <Button needsNetwork variant="secondary" icon="edit" block onClick={() => onEdit(transaction)} data-autofocus>
            {t('common.edit')}
          </Button>
        )}
        <Button needsNetwork variant="danger" icon="trash" block onClick={() => onDelete(transaction)}>
          {t('common.delete')}
        </Button>
      </div>
    </Drawer>
  );
}
