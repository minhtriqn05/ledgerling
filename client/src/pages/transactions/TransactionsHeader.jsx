import { useTranslation } from 'react-i18next';
import { formatDate } from '../../utils/format.js';
import { formatMonthTitle, fromDateInput } from '../../utils/vnDate.js';
import Button from '../../components/Button/Button.jsx';
import Changing from '../../components/Changing/Changing.jsx';
import MonthPicker from '../../components/MonthPicker/MonthPicker.jsx';
import PageHeader from '../../components/PageHeader/PageHeader.jsx';
import ExportButton from './ExportButton.jsx';
import MonthTotals from './MonthTotals.jsx';
import { isNarrowed } from './transactionFilters.js';

// "12 Oct 2026 – 20 Oct 2026", one day alone, "From 12 Oct 2026" or "Until 20 Oct 2026"
function formatRange(t, { from, to }) {
  const start = from && formatDate(fromDateInput(from));
  const end = to && formatDate(fromDateInput(to));
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start ? t('transactions.fromDate', { date: start }) : t('transactions.untilDate', { date: end });
}

// The hero: which period is shown and how many transactions it has (or how many of them fit a search or a filter), the totals
// of the month and the actions of the page.
// list: what useTransactions() gives. The totals are hidden with a date range, and when the list could not be read.
export default function TransactionsHeader({ list, onImport, onAdd }) {
  const { t } = useTranslation();
  const { filters, shown, changing, loading, error, meta, change } = list;
  const { month, hasRange } = filters;
  const { totals } = meta;
  const ready = !loading && !error;
  const period = shown.hasRange ? formatRange(t, shown) : formatMonthTitle(shown.month);
  const found = isNarrowed({ ...shown, hasRange: false });
  const count = (number) => ` · ${t(found ? 'transactions.results' : 'transactions.count', { count: number })}`;
  const showTotals = !hasRange && !error && (totals || loading || changing);

  return (
    <PageHeader
      icon="transactions"
      title={t('nav.transactions')}
      subtitle={ready ? `${period}${count(meta.total)}` : period}
      subtitleReserve={ready ? undefined : count(10)}
      stats={
        showTotals && (
          <Changing busy={totals !== undefined && totals.month !== month}>
            <MonthTotals month={totals?.month ?? month} totals={totals} />
          </Changing>
        )
      }
    >
      {/* Picking a month leaves the date range */}
      <MonthPicker month={month} onChange={(value) => change({ month: value, from: '', to: '' })} />
      <Button needsNetwork variant="secondary" icon="upload" onClick={onImport}>
        {t('import.title')}
      </Button>
      <ExportButton filters={filters} disabled={!ready || meta.total === 0} />
      <Button needsNetwork icon="plus" onClick={onAdd}>
        {t('transactions.add')}
      </Button>
    </PageHeader>
  );
}
