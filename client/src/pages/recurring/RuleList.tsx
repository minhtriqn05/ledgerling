import { useTranslation } from 'react-i18next';
import { stableKey } from '../../data/patch.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import Button from '../../components/Button/Button.tsx';
import EmptyState from '../../components/EmptyState/EmptyState.tsx';
import ErrorState from '../../components/ErrorState/ErrorState.tsx';
import LoadingState from '../../components/LoadingState/LoadingState.tsx';
import LongList from '../../components/LongList/LongList.tsx';
import { SideSection } from '../../components/PageSection/PageSection.tsx';
import RuleRow from './RuleRow.tsx';
import type { useRules } from './useRules.ts';
import styles from './RuleRow.module.css';

interface RuleListProps {
  recurring: ReturnType<typeof useRules>;
  onOpen: Dialogs['open'];
}

// "Coming up": the rules, in one of four states: loading, error, empty or the rows.
// recurring: what useRules gives. onOpen(name, what) opens one of the dialogs of the page (RuleDialogs.tsx).
export default function RuleList({ recurring, onOpen }: RuleListProps) {
  const { t } = useTranslation();
  const { rules, loading, error, reload, toggle } = recurring;

  function renderRules() {
    if (loading) return <LoadingState skeleton="rows" count={5} height="64px">{t('recurring.loading')}</LoadingState>;
    if (error) return <ErrorState message={error} onRetry={reload} />;
    if (rules.length === 0) return <EmptyState object="loop" title={t('recurring.emptyTitle')} text={t('recurring.emptyText')} />;
    return (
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
    );
  }

  return (
    <SideSection
      title={t('recurring.comingUp')}
      text={t('recurring.text')}
      actions={
        <Button needsNetwork size="sm" icon="plus" onClick={() => onOpen('form', { rule: null })} disabled={loading || Boolean(error)}>
          {t('recurring.add')}
        </Button>
      }
    >
      {renderRules()}
    </SideSection>
  );
}
