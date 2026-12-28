import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { Row } from '../../outbox/entry.ts';
import { isDebtTransaction } from '../../utils/transactionKinds.ts';
import { categoryName } from '../../utils/transactionNames.ts';
import { formatDayShort, toDateInput } from '../../utils/vnDate.ts';
import Icon from '../Icon.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './TransactionLine.module.css';

interface LineTextProps {
  transaction: Row;
  showDate?: boolean;
  tags?: ReactNode; // in the place of the plain tags
}

// The small words under the name of a transaction: what it is, where its money is, its tags. A debt transaction is in no total, so it
// says "Vay nợ" in the place of its category. Two marks: a rule wrote it down, or it is only on this device so far (outbox/).
export default function LineText({ transaction, showDate = false, tags }: LineTextProps) {
  const { t } = useTranslation();
  const { wallet, date, recurringRuleId, waiting } = transaction;
  const what = isDebtTransaction(transaction) ? t('transactions.label.debt') : categoryName(t, transaction);
  const parts = [what, wallet?.name, showDate && formatDayShort(toDateInput(date))].filter(Boolean);
  return (
    <small className={styles.about}>
      {parts.join(' · ')}
      {tags ?? (transaction.tags ?? []).map((tag) => <i key={tag}> #{tag}</i>)}
      {recurringRuleId && (
        <span className={styles.sign}>
          <Icon name="repeat" size={14} />
          <SrOnly>{t('transactions.recurringLabel')}</SrOnly>
        </span>
      )}
      {waiting && (
        <span className={styles.waiting}>
          <Icon name="clock" size={14} />
          {t('outbox.waiting')}
        </span>
      )}
    </small>
  );
}
