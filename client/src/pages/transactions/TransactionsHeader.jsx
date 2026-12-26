import { useTranslation } from 'react-i18next';
import { formatDate } from '../../utils/format.js';
import { formatMonth, fromDateInput } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ExportButton from './ExportButton.jsx';
import MonthTotals from './MonthTotals.jsx';

// "12 Oct 2026 – 20 Oct 2026", "From 12 Oct 2026" or "Until 20 Oct 2026"
function formatRange(t, { from, to }) {
  const start = from && formatDate(fromDateInput(from));
  const end = to && formatDate(fromDateInput(to));
  if (start && end) return `${start} – ${end}`;
  return start ? t('transactions.fromDate', { date: start }) : t('transactions.untilDate', { date: end });
}

// The hero: which period is shown and how many transactions it has, the totals of the month and the actions of the page.
// list: what useTransactions() gives. The totals are hidden with a date range, and when they or the list could not be read.
export default function TransactionsHeader({ list, onImport, onAdd }) {
  const { t } = useTranslation();
  const { filters, loading, error, ready, summary, meta, apiFilters, changeFilters } = list;
  const { month, hasRange } = filters;
  const period = hasRange ? formatRange(t, filters) : formatMonth(month);
  const count = (number) => ` · ${t('transactions.count', { count: number })}`;
  const showTotals = !hasRange && !error && !summary?.failed;

  return (
    <PageHeader
      icon="transactions"
      title={t('nav.transactions')}
      subtitle={ready ? `${period}${count(meta.total)}` : period}
      subtitleReserve={ready ? undefined : count(10)}
      stats={showTotals && <MonthTotals month={month} summary={loading ? null : summary} />}
    >
      {/* Picking a month leaves the date range */}
      <MonthPicker month={month} onChange={(value) => changeFilters({ month: value, from: '', to: '' })} />
      <Button needsNetwork variant="secondary" icon="upload" onClick={onImport} disabled={loading}>
        {t('import.title')}
      </Button>
      <ExportButton apiFilters={apiFilters} disabled={!ready || meta.total === 0} />
      <Button needsNetwork icon="plus" onClick={onAdd} disabled={loading}>
        {t('transactions.add')}
      </Button>
    </PageHeader>
  );
}
