import { useTranslation } from 'react-i18next';
import { formatCompactVnd, formatVnd } from '../../utils/format.js';
import { lazyChart } from '../../components/Chart/lazyChart.jsx';
import { useTapAway } from '../../components/Chart/useTapAway.js';
import { loadRing } from './charts.js';
import styles from './CategoryDonut.module.css';

const DonutRing = lazyChart(loadRing);

// Share of spending per category: a ring of rounded segments with small gaps, the total in the middle.
// data: [{ name, color (hex of the category), total }]
export default function CategoryDonut({ data, total }) {
  const { t } = useTranslation();
  const [chartRef, tooltipActive] = useTapAway();

  return (
    <div ref={chartRef} className={styles.donut} role="img" aria-label={t('dashboard.donutLabel', { total: formatVnd(total) })}>
      <DonutRing data={data} tooltipActive={tooltipActive} />
      <div className={styles.donutCenter}>
        <strong>{formatCompactVnd(total)}</strong>
        <span>{t('common.totalExpense')}</span>
      </div>
    </div>
  );
}
