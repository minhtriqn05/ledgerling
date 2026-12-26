import { useTranslation } from 'react-i18next';
import { formatMonth } from '../utils/vnDate.js';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.jsx';
import YearPicker from '../components/YearPicker/YearPicker.jsx';
import Button from '../components/Button/Button.jsx';
import MonthlyTab from './reports/MonthlyTab.jsx';
import YearlyTab from './reports/YearlyTab.jsx';
import CalendarTab from './reports/CalendarTab.jsx';
import ReportTabs from './reports/ReportTabs.jsx';
import { useReportParams } from './reports/useReportParams.js';
import styles from './ReportsPage.module.css';

// Reports with three tabs: Monthly, Yearly and Calendar. On paper only the title and the report are left.
export default function ReportsPage() {
  const { t } = useTranslation();
  const { tab, month, year, selectTab, changePeriod } = useReportParams();

  return (
    <Page>
      <PageHeader icon="reports" title={t('nav.reports')} subtitle={t(`reports.subtitle.${tab}`, { month: formatMonth(month), year })}>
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
