import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { YearlyReport } from '../../api/types.ts';
import { formatMonthShort } from '../../utils/vnDate.ts';
import Vnd from '../../components/Amount/Vnd.tsx';
import Button from '../../components/Button/Button.tsx';
import ReportTable from './ReportTable.tsx';
import styles from './YearTable.module.css';

// A month of the report. While the report loads only its name is known.
export type ShownMonth = Pick<YearlyReport['months'][number], 'month'> & Partial<YearlyReport['months'][number]>;

// Nothing at all has no color
const toneOf = (amount?: number, tone?: string) => (amount === 0 ? styles.nothing : tone);
const isEmpty = (month: ShownMonth) => month.income === 0 && month.expense === 0;

// The exact numbers of the 12 months. Months without anything say nothing nine times over, so they wait behind a button.
export default function YearTable({ months }: { months: ShownMonth[] }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const empty = months.filter(isEmpty).length;

  return (
    <>
      <ReportTable tight label={t('reports.monthByMonth')}>
        <thead>
          <tr>
            <th scope="col">{t('reports.month')}</th>
            <th scope="col">{t('common.income')}</th>
            <th scope="col">{t('common.expense')}</th>
            <th scope="col">{t('common.net')}</th>
          </tr>
        </thead>
        <tbody>
          {months.filter((month) => all || !isEmpty(month)).map((m) => (
            <tr key={m.month}>
              <th scope="row">{formatMonthShort(m.month)}</th>
              <td className={toneOf(m.income, styles.income)}>
                <Vnd value={m.income} />
              </td>
              <td className={toneOf(m.expense, styles.expense)}>
                <Vnd value={m.expense} />
              </td>
              <td className={toneOf(m.balance)}>
                <Vnd value={m.balance} />
              </td>
            </tr>
          ))}
        </tbody>
      </ReportTable>
      {empty > 0 && (
        <Button variant="secondary" size="sm" className={styles.more} aria-expanded={all} onClick={() => setAll(!all)}>
          {t(all ? 'reports.hideEmptyMonths' : 'reports.showEmptyMonths', { count: empty })}
        </Button>
      )}
    </>
  );
}
