import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import { formatDate } from '../../utils/format.ts';
import { categoryName, isSavingLine } from '../../utils/transactionKinds.ts';
import Icon from '../../components/Icon.tsx';
import styles from './TransactionFacts.module.css';

function Fact({ name, className, children }: { name: string; className?: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd className={className}>{children}</dd>
    </div>
  );
}

// Everything known about one transaction, as names and values. A debt transaction names its debt (and links to the Debts
// page), a savings line its goal.
export default function TransactionFacts({ transaction }: { transaction: Transaction }) {
  const { t } = useTranslation();
  const { type, debtKind, debt, goal, wallet, date, note, tags = [], recurringRuleId } = transaction;
  const typeLabel = type === 'debt' ? `${t('common.debt')} · ${t(`categories.kind.${debtKind}`)}` : t(`common.${type}`);

  return (
    <dl className={styles.facts}>
      <Fact name={t('common.category')}>{categoryName(t, transaction)}</Fact>
      <Fact name={t('common.type')}>{isSavingLine(transaction) ? t('transactions.label.saving') : typeLabel}</Fact>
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
      {wallet && <Fact name={t('wallets.wallet')}>{wallet.name}</Fact>}
      <Fact name={t('common.date')}>{formatDate(date)}</Fact>
      <Fact name={t('common.note')}>{note || '—'}</Fact>
      <Fact name={t('common.tags')}>{tags.length > 0 ? tags.map((tag) => `#${tag}`).join(' ') : '—'}</Fact>
      {recurringRuleId && (
        <Fact name={t('transactions.recurringLabel')} className={styles.recurring}>
          <Icon name="repeat" size={14} />
          {t('transactions.fromRule')}
        </Fact>
      )}
    </dl>
  );
}
