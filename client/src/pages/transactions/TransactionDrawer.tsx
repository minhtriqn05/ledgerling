import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import BackButton from '../../components/BackButton/BackButton.tsx';
import Breadcrumbs from '../../components/Breadcrumbs/Breadcrumbs.tsx';
import Drawer from '../../components/Drawer/Drawer.tsx';
import TransactionDetails from './TransactionDetails.tsx';
import styles from './TransactionDrawer.module.css';

interface TransactionDrawerProps {
  transaction: Transaction;
  onEdit: (transaction: Transaction) => void;
  onDelete: (transaction: Transaction) => void;
  onClose: () => void;
}

// The details of one transaction over the page, opened by a click on its row where there is no room beside the list
export default function TransactionDrawer({ transaction, onEdit, onDelete, onClose }: TransactionDrawerProps) {
  const { t } = useTranslation();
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
      <TransactionDetails transaction={transaction} onEdit={onEdit} onDelete={onDelete} autoFocus />
    </Drawer>
  );
}
