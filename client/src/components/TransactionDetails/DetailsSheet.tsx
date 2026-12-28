import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import { useDeleteWithUndo } from '../../hooks/useDeleteWithUndo.ts';
import { amountTone, formatTransactionAmount, isSavingLine } from '../../utils/transactionKinds.ts';
import { categoryName, transactionTitle } from '../../utils/transactionNames.ts';
import { formatDayTitle, toDateInput } from '../../utils/vnDate.ts';
import Button from '../Button/Button.tsx';
import CategoryMark from '../CategoryMark/CategoryMark.tsx';
import Facts, { Fact } from '../Facts/Facts.tsx';
import Icon from '../Icon.tsx';
import Modal from '../Modal/Modal.tsx';
import styles from './DetailsSheet.module.css';

// A debt transaction names its debt, a savings line its goal
function Belongs({ transaction: { debt, goal } }: { transaction: Transaction }) {
  const { t } = useTranslation();
  return (
    <>
      {debt && (
        <Fact name={t('transactions.debt.of')}>
          <Link to="/debts">{debt.person}</Link>
        </Fact>
      )}
      {goal && (
        <Fact name={t('transactions.savingOf')}>
          <Link to="/savings">{goal.name}</Link>
        </Fact>
      )}
    </>
  );
}

// What it means for the totals: neither a debt nor a savings line is what it looks like
function kindText(transaction: Transaction) {
  if (transaction.type === 'debt') return 'details.debt';
  return isSavingLine(transaction) ? 'details.saving' : `common.${transaction.type}`;
}

function AllFacts({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation();
  const { wallet, date, tags = [], recurringRuleId } = transaction;
  return (
    <Facts>
      <Fact name={t('common.category')}>{categoryName(t, transaction)}</Fact>
      <Fact name={t('common.type')}>{t(kindText(transaction))}</Fact>
      <Belongs transaction={transaction} />
      {wallet && <Fact name={t('wallets.wallet')}>{wallet.name}</Fact>}
      {tags.length > 0 && <Fact name={t('common.tags')}>{tags.map((tag) => `#${tag}`).join(' ')}</Fact>}
      <Fact name={t('common.date')}>{formatDayTitle(toDateInput(date))}</Fact>
      {recurringRuleId && (
        <Fact name={t('transactions.recurringLabel')}>
          <Icon name="repeat" size={15} /> {t('transactions.fromRule')}
        </Fact>
      )}
    </Facts>
  );
}

interface DetailsSheetProps {
  transaction: Transaction;
  onEdit: () => void;
  onClose: () => void;
}

// Everything known about one transaction, and what can be done with it. A savings line cannot be edited, so it has no Edit button; a
// note says what Delete does with its money.
export default function DetailsSheet({ transaction, onEdit, onClose }: DetailsSheetProps) {
  const { t } = useTranslation();
  const remove = useDeleteWithUndo();
  const isLocked = isSavingLine(transaction);
  const isDebt = transaction.type === 'debt';
  const removeAndClose = () => {
    onClose();
    remove(transaction);
  };

  return (
    <Modal title={transactionTitle(t, transaction)} before={<CategoryMark category={transaction.category} size={58} />} onClose={onClose}>
      <p className={styles.amount} data-tone={amountTone(transaction)}>
        {formatTransactionAmount(transaction)}
      </p>
      <AllFacts transaction={transaction} />
      {isLocked && <p className={styles.note}>{t(`transactions.savingLocked.${transaction.amount < 0 ? 'withdrawal' : 'deposit'}`)}</p>}
      <div className={styles.buttons}>
        {!isLocked && (
          <Button needsNetwork={isDebt} variant="secondary" icon="edit" onClick={onEdit} data-autofocus>
            {t('common.edit')}
          </Button>
        )}
        <Button needsNetwork={isDebt} variant="danger" icon="trash" onClick={removeAndClose}>
          {t('common.delete')}
        </Button>
      </div>
    </Modal>
  );
}
