import { useTranslation } from 'react-i18next';
import { lazyChart } from '../../components/Chart/lazyChart.jsx';
import { useTapAway } from '../../components/Chart/useTapAway.js';
import { loadCapsules } from './charts.js';
import styles from './MonthlyExpenseChart.module.css';

const MonthCapsules = lazyChart(loadCapsules);

// Expense of the last months. data: [{ month: 'YYYY-MM', label: 'Oct', expense }], selected: the 'YYYY-MM' to highlight.
export default function MonthlyExpenseChart({ data, selected }) {
  const { t } = useTranslation();
  const [chartRef, tooltipActive] = useTapAway();

  return (
    <div ref={chartRef} className={styles.barChart} role="img" aria-label={t('dashboard.barLabel')}>
      <MonthCapsules data={data} selected={selected} tooltipActive={tooltipActive} />
    </div>
  );
}
