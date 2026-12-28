import type { ComponentType, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { currentMonth } from '../utils/vnDate.ts';
import Button from '../components/Button/Button.tsx';
import MonthPicker from '../components/MonthPicker/MonthPicker.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import PageSection from '../components/PageSection/PageSection.tsx';
import SegmentedControl from '../components/SegmentedControl/SegmentedControl.tsx';
import YearPicker from '../components/YearPicker/YearPicker.tsx';
import CalendarTab, { CalendarWords } from './reports/CalendarTab.tsx';
import MonthlyTab, { MonthChart, MonthWords } from './reports/MonthlyTab.tsx';
import YearlyTab, { YearChart, YearWords } from './reports/YearlyTab.tsx';
import { TABS, useReportParams, type ReportTab } from './reports/useReportParams.ts';
import styles from './ReportsPage.module.css';

interface Report {
  Words: ComponentType<{ period: string }>; // below the period, in the head
  Chart: ComponentType<{ period: string }>; // in the first part of the page, beside the three tabs
  Rest?: ComponentType<{ period: string }>;
}
const REPORTS: Record<ReportTab, Report> = {
  monthly: { Words: MonthWords, Chart: MonthChart, Rest: MonthlyTab },
  yearly: { Words: YearWords, Chart: YearChart, Rest: YearlyTab },
  calendar: { Words: CalendarWords, Chart: CalendarTab },
};

// The reports: a month, a year or a calendar. The switch between them stays where it is, and what it changes stands around it.
// On paper only the period and the report are left.
export default function ReportsPage() {
  const { t } = useTranslation();
  const { tab, month, year, selectTab, changePeriod } = useReportParams();
  const { Words, Chart, Rest } = REPORTS[tab];
  const period = tab === 'yearly' ? year : month;
  const picker: ReactNode =
    tab === 'yearly' ? (
      <YearPicker year={year} onChange={(next) => changePeriod({ year: next })} />
    ) : (
      <MonthPicker month={month} onChange={(next) => changePeriod({ month: next })} />
    );
  const sixMonths = tab === 'monthly' && month !== currentMonth();

  return (
    <Page head={<PageHeader object="bars" title={t('nav.reports')} lead={picker} subtitle={<Words period={period} />} />}>
      <PageSection
        title={t(sixMonths ? 'reports.title.monthlyBefore' : `reports.title.${tab}`)}
        actions={
          <SegmentedControl
            label={t('reports.type')}
            options={TABS.map((id) => ({ value: id, label: t(`reports.tabs.${id}`) }))}
            value={tab}
            onChange={selectTab}
          />
        }
      >
        <Chart key={period} period={period} />
      </PageSection>
      {Rest && <Rest period={period} />}
      <Button variant="secondary" icon="print" className={styles.print} onClick={() => window.print()}>
        {t('reports.print')}
      </Button>
    </Page>
  );
}
