import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.tsx';
import { stableKey } from '../../data/patch.ts';
import Card from '../../components/Card/Card.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import LongList from '../../components/LongList/LongList.tsx';
import RuleRow from './RuleRow.tsx';
import type { useRules } from './useRules.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import styles from './RuleList.module.css';

interface RuleListProps {
  recurring: ReturnType<typeof useRules>;
  onOpen: Dialogs['open'];
}

// The rules, in one of four states: loading, error, empty or the rows.
// recurring: what useRules gives. onOpen(name, what) opens one of the dialogs of the page (RuleDialogs.tsx).
export default function RuleList({ recurring, onOpen }: RuleListProps) {
  const { t } = useTranslation();
  const { rules, loading, error, reload, toggle } = recurring;

  if (loading) {
    return (
      <Card>
        <LoadingState skeleton="rows" count={4} className={styles.waiting}>
          {t('recurring.loading')}
        </LoadingState>
      </Card>
    );
  }
  if (error) return <ErrorState message={error} onRetry={reload} />;

  if (rules.length === 0) {
    return (
      <EmptyState title={t('recurring.emptyTitle')} text={t('recurring.emptyText')}>
        <Button needsNetwork icon="plus" onClick={() => onOpen('form', { rule: null })}>
          {t('recurring.add')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <Card>
      <LongList items={rules}>
        {(shown) => (
          <ul className={styles.list}>
            {shown.map((rule) => (
              <RuleRow
                key={stableKey(rule)}
                rule={rule}
                onToggle={toggle}
                onEdit={() => onOpen('form', { rule })}
                onDelete={() => onOpen('delete', { rule })}
              />
            ))}
          </ul>
        )}
      </LongList>
    </Card>
  );
}
