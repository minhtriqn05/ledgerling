import { useTranslation } from 'react-i18next';
import { debtTotals } from '../../utils/debts.js';
import { formatVnd } from '../../utils/format.js';
import Button from '../../components/Button/Button.jsx';
import { HeroStat, HeroStats } from '../../components/PageHeader/HeroStat.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';

// The top of the Debts page: what is still to pay back and to collect, and the buttons of a new debt.
// debts: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (DebtDialogs.jsx).
export default function DebtsHeader({ debts, onOpen }) {
  const { t } = useTranslation();
  const ready = !debts.loading && !debts.error;
  const { payable, receivable } = debtTotals(debts.data ?? []);
  // Undefined while they load: the place of the number is kept (HeroStat)
  const total = (amount) => (ready ? formatVnd(amount) : undefined);
  const openForm = (kind) => onOpen('form', { debt: null, kind });

  return (
    <PageHeader
      icon="debt"
      title={t('nav.debts')}
      subtitle={t('debts.subtitle')}
      stats={
        debts.error ? null : (
          <HeroStats label={t('nav.debts')}>
            <HeroStat tone="expense" icon="arrowUpRight" label={t('debts.payable')} value={total(payable)} testId="debts-payable" />
            <HeroStat
              tone="income"
              icon="arrowDownLeft"
              label={t('debts.receivable')}
              value={total(receivable)}
              testId="debts-receivable"
            />
          </HeroStats>
        )
      }
    >
      <Button needsNetwork variant="secondary" icon="plus" disabled={!ready} onClick={() => openForm('lend')}>
        {t('debts.newLend')}
      </Button>
      <Button needsNetwork icon="plus" disabled={!ready} onClick={() => openForm('borrow')}>
        {t('debts.newBorrow')}
      </Button>
    </PageHeader>
  );
}
