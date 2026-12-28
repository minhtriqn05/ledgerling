import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import { formatVnd } from '../../utils/format.ts';
import { formatDayShort, toDateInput } from '../../utils/vnDate.ts';
import Icon from '../../components/Icon.tsx';
import LongList from '../../components/LongList/LongList.tsx';
import PageSection from '../../components/PageSection/PageSection.tsx';
import PersonMark from '../../components/PersonMark/PersonMark.tsx';
import styles from './SettledDebts.module.css';

// The debts with nothing left, each on one line. A press on one shows how it was paid back.
export default function SettledDebts({ debts, onOpen }: { debts: Debt[]; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const settled = debts.filter(({ status }) => status === 'settled');
  if (settled.length === 0) return null;
  return (
    <PageSection title={t('debts.status.settled')}>
      <LongList items={settled}>
        {(shown) => (
          <ul className={styles.list}>
            {shown.map((debt) => (
              <li key={debt._id}>
                <button type="button" aria-haspopup="dialog" data-testid="settled-debt" onClick={() => onOpen('history', { debt })}>
                  <PersonMark name={debt.person} />
                  <span className={styles.words}>
                    <b>{debt.person}</b>
                    <small>{t(`debts.settledLine.${debt.kind}`, { amount: formatVnd(debt.principal), date: formatDayShort(toDateInput(debt.date)) })}</small>
                  </span>
                  <span className={styles.status}>
                    <Icon name="check" size={18} />
                    {t('debts.status.settled')}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </LongList>
    </PageSection>
  );
}
