import { useTranslation } from 'react-i18next';
import { debtTotals } from '../../utils/debts.ts';
import RollingNumber from '../../components/Amount/RollingNumber.tsx';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import styles from './DebtsHeader.module.css';
import type { useDebts } from './useDebts.ts';

// The head of the Debts page: what is still to pay back and what is still to collect. debts: what useAnswer gives.
export default function DebtsHeader({ debts }: { debts: ReturnType<typeof useDebts> }) {
  const { t } = useTranslation();
  const totals: Partial<ReturnType<typeof debtTotals>> = debts.data ? debtTotals(debts.data) : {};

  return (
    <PageHeader
      object="rings"
      title={t('nav.debts')}
      lead={
        <div className={styles.two}>
          <div>
            <p>{t('debts.payable')}</p>
            <RollingNumber value={totals.payable} testId="debts-payable" />
          </div>
          <div>
            <p>{t('debts.receivable')}</p>
            <RollingNumber value={totals.receivable} testId="debts-receivable" />
          </div>
        </div>
      }
    />
  );
}
