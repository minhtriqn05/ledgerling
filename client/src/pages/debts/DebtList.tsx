import { useTranslation } from 'react-i18next';
import type { Debt } from '../../api/types.ts';
import { stableKey } from '../../data/patch.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import { useAppOutlet } from '../../components/AppLayout/appOutlet.ts';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import LongList from '../../components/LongList/LongList.tsx';
import PageSection, { TwoSections } from '../../components/PageSection/PageSection.tsx';
import DebtCard from './DebtCard.tsx';
import styles from './DebtList.module.css';
import SettledDebts from './SettledDebts.tsx';
import type { useDebts } from './useDebts.ts';

const PAYMENTS = { borrow: 'repay', lend: 'collect' } as const;

interface DebtListProps {
  debts: ReturnType<typeof useDebts>;
  onOpen: Dialogs['open'];
}

// The open debts of one kind, or the words that there are none
function OpenDebts({ kind, debts, onOpen }: { kind: Debt['kind']; debts: Debt[]; onOpen: Dialogs['open'] }) {
  const { t } = useTranslation();
  const { openEntry } = useAppOutlet();
  const open = debts.filter((debt) => debt.kind === kind && debt.status === 'open');
  if (open.length === 0) return <EmptyState object="shield" title={t(`debts.none.${kind}`)} text={t('debts.noneText')} />;
  return (
    <LongList items={open}>
      {(shown) => (
        <ul className={styles.list}>
          {shown.map((debt) => (
            <li key={stableKey(debt)}>
              <DebtCard
                debt={debt}
                onPay={() => openEntry({ kind: PAYMENTS[kind], debt })}
                onHistory={() => onOpen('history', { debt })}
                onEdit={() => onOpen('form', { debt })}
                onDelete={() => onOpen('delete', { debt })}
              />
            </li>
          ))}
        </ul>
      )}
    </LongList>
  );
}

// What the user owes and what others owe, side by side, and below them what is settled.
// debts: what useAnswer gives. onOpen(name, what) opens one of the dialogs of the page (DebtDialogs.tsx).
export default function DebtList({ debts, onOpen }: DebtListProps) {
  const { t } = useTranslation();
  const { openEntry } = useAppOutlet();
  if (debts.error) return <ErrorState message={debts.error} onRetry={debts.reload} />;

  const column = (kind: Debt['kind']) => (
    <PageSection
      title={t(`debts.columns.${kind}`)}
      actions={
        <Button needsNetwork size="sm" variant="secondary" icon="plus" disabled={!debts.data} onClick={() => openEntry({ kind })}>
          {t(`entry.kinds.${kind}`)}
        </Button>
      }
    >
      {debts.data ? (
        <OpenDebts kind={kind} debts={debts.data} onOpen={onOpen} />
      ) : (
        <LoadingState skeleton="cards" count={1} minWidth="100%" height="178px">
          {t('debts.loading')}
        </LoadingState>
      )}
    </PageSection>
  );

  return (
    <>
      <TwoSections>
        {column('borrow')}
        {column('lend')}
      </TwoSections>
      <SettledDebts debts={debts.data ?? []} onOpen={onOpen} />
    </>
  );
}
