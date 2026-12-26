import { useSearchParams } from 'react-router-dom';
import type { IconName } from '../../components/Icon.tsx';
import { MAX_YEAR, MIN_YEAR, currentMonth, isAppMonth } from '../../utils/vnDate.ts';

// The three reports, in the order of their tabs
export type ReportTab = 'monthly' | 'yearly' | 'calendar';
export const TABS: { id: ReportTab; icon: IconName }[] = [
  { id: 'monthly', icon: 'chart' },
  { id: 'yearly', icon: 'reports' },
  { id: 'calendar', icon: 'calendar' },
];

const YEAR_REGEX = /^\d{4}$/;

// A value that is missing or hand-edited into nonsense falls back to its default, so the API never gets a value it refuses.
function readParams(searchParams: URLSearchParams) {
  const tab = searchParams.get('tab');
  const month = searchParams.get('month');
  const year = searchParams.get('year');
  const validMonth = month && isAppMonth(month) ? month : currentMonth();
  return {
    // A tab of the list is one of the three
    tab: TABS.some((t) => t.id === tab) ? (tab as ReportTab) : 'monthly',
    month: validMonth,
    // Without a year the Yearly tab shows the year of the chosen month
    year: year && YEAR_REGEX.test(year) && Number(year) >= MIN_YEAR && Number(year) <= MAX_YEAR ? year : validMonth.slice(0, 4),
  };
}

// The tab and the period of the Reports page. They live in the URL (?tab=calendar&month=2026-10 or ?tab=yearly&year=2026), so
// F5 and shared links show the same report, and the insights on the Dashboard can link straight to a tab.
export function useReportParams() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { tab, month, year } = readParams(searchParams);

  // The month is always kept, so Monthly -> Yearly -> Calendar comes back to the same month. The year is only written on the
  // Yearly tab; without it the year of the month is used, so a new month never leaves an old year behind.
  function paramsFor(nextTab: ReportTab, changes: { month?: string; year?: string } = {}) {
    const next: Record<string, string> = { tab: nextTab, month: changes.month ?? month };
    if (nextTab === 'yearly') next.year = changes.year ?? year;
    return next;
  }

  function selectTab(nextTab: ReportTab) {
    setSearchParams(paramsFor(nextTab));
  }

  // changes: { month } or { year }. The period arrows replace the history entry, so Back does not walk through every month
  // that was clicked.
  function changePeriod(changes: { month?: string; year?: string }) {
    setSearchParams(paramsFor(tab, changes), { replace: true });
  }

  return { tab, month, year, selectTab, changePeriod };
}
