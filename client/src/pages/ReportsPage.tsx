import { useTranslation } from 'react-i18next';
import { reportOfMonth, reportOfYear } from '../data/queries.ts';
import { useAnswer, useShown } from '../data/useAnswer.ts';
import { formatMonth } from '../utils/vnDate.ts';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.tsx';
import YearPicker from '../components/YearPicker/YearPicker.tsx';
import Button from '../components/Button/Button.tsx';
import MonthlyTab from './reports/MonthlyTab.tsx';
import YearlyTab from './reports/YearlyTab.tsx';
import CalendarTab from './reports/CalendarTab.tsx';
import ReportTabs from './reports/ReportTabs.tsx';
import { useReportParams, type ReportTab } from './reports/useReportParams.ts';
import styles from './ReportsPage.module.css';

// The period of the report on screen, which stays there while that of another period is on its way. The tab below asks the same
// question, so this costs no request. The month and the year have a memory of their own: a change of tab changes neither.
function useShownPeriod({ tab, month, year }: { tab: ReportTab; month: string; year: string }) {
  const yearly = tab === 'yearly';
  const ofMonth = useAnswer(reportOfMonth(month), { keepPrevious: true, enabled: !yearly });
  const ofYear = useAnswer(reportOfYear(year), { keepPrevious: true, enabled: yearly });
  return { month: useShown(month, ofMonth.changing), year: useShown(year, ofYear.changing) };
}

// Reports with three tabs: Monthly, Yearly and Calendar. On paper only the title and the report are left.
export default function ReportsPage() {
  const { t } = useTranslation();
  const { tab, month, year, selectTab, changePeriod } = useReportParams();
  const shown = useShownPeriod({ tab, month, year });
  const subtitle = t(`reports.subtitle.${tab}`, { month: formatMonth(shown.month), year: shown.year });

  return (
    <Page>
      <PageHeader icon="reports" title={t('nav.reports')} subtitle={subtitle}>
        {tab === 'yearly' ? (
          <YearPicker year={year} onChange={(nextYear) => changePeriod({ year: nextYear })} />
        ) : (
          <MonthPicker month={month} onChange={(nextMonth) => changePeriod({ month: nextMonth })} />
        )}
        <Button variant="secondary" icon="print" onClick={() => window.print()}>
          {t('reports.print')}
        </Button>
      </PageHeader>

      <ReportTabs selected={tab} onSelect={selectTab} />

      <div id="reports-panel" className={styles.panel} role="tabpanel" aria-labelledby={`reports-tab-${tab}`}>
        {tab === 'monthly' && <MonthlyTab month={month} />}
        {tab === 'yearly' && <YearlyTab year={year} />}
        {tab === 'calendar' && <CalendarTab month={month} />}
      </div>
    </Page>
  );
}
