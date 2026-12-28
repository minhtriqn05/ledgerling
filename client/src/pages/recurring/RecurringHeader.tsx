import { useTranslation } from 'react-i18next';
import { formatDayShort, toDateInput } from '../../utils/vnDate.ts';
import PageHeader from '../../components/PageHeader/PageHeader.tsx';
import type { useRules } from './useRules.ts';

// The head of the Recurring page: how many rules are on, and which one is next. recurring: what useRules gives.
export default function RecurringHeader({ recurring: { rules, loading, error } }: { recurring: ReturnType<typeof useRules> }) {
  const { t } = useTranslation();
  const ready = !loading && !error;
  const on = rules.filter(({ active, ended }) => active && !ended);
  // The API sorts them by their next run. One that is being saved has none yet.
  const next = on.find(({ nextRunDate }) => nextRunDate);

  return (
    <PageHeader
      object="loop"
      title={t('nav.recurring')}
      subtitle={
        ready && (
          <>
            {t('recurring.onCount', { count: on.length })}
            {next && ` ${t('recurring.nearest', { name: next.note || next.category.name, date: formatDayShort(toDateInput(next.nextRunDate)) })}`}
          </>
        )
      }
      subtitleReserve={ready ? undefined : t('recurring.onCount', { count: 10 })}
    />
  );
}
