import { useTranslation } from 'react-i18next';
import Button from '../../components/Button/Button.jsx';
import Card from '../../components/Card/Card.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ErrorState from '../../components/ErrorState/ErrorState.jsx';
import LoadingState from '../../components/LoadingState/LoadingState.jsx';
import RuleRow from './RuleRow.jsx';
import styles from './RuleList.module.css';

// The rules, in one of four states: loading, error, empty or the rows.
// recurring: what useRules gives. onOpen(dialog) opens one of the dialogs of the page (RuleDialogs.jsx).
export default function RuleList({ recurring, onOpen }) {
  const { t } = useTranslation();
  const { rules, loading, error, reload, togglingId, toggle } = recurring;

  if (loading) return <LoadingState skeleton="rows">{t('recurring.loading')}</LoadingState>;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  if (rules.length === 0) {
    return (
      <EmptyState icon="repeat" title={t('recurring.emptyTitle')} text={t('recurring.emptyText')}>
        <Button needsNetwork icon="plus" onClick={() => onOpen({ type: 'form', rule: null })}>
          {t('recurring.add')}
        </Button>
      </EmptyState>
    );
  }

  return (
    <Card>
      <ul className={styles.list}>
        {rules.map((rule, index) => (
          <RuleRow
            key={rule._id}
            index={index}
            rule={rule}
            toggling={togglingId === rule._id}
            onToggle={toggle}
            onEdit={() => onOpen({ type: 'form', rule })}
            onDelete={() => onOpen({ type: 'delete', rule })}
          />
        ))}
      </ul>
    </Card>
  );
}
