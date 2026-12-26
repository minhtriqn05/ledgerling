import type { PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import ChartCard from '../../components/Chart/ChartCard.tsx';
import { useCursor } from '../../components/Chart/useCursor.ts';
import { useGrowsIn } from '../../components/Chart/useGrowsIn.ts';
import { ringSlices } from '../../utils/chartPaths.ts';
import { formatCompactVnd, formatShare, formatVnd } from '../../utils/format.ts';
import styles from './CategoryDonut.module.css';

export interface DonutSlice {
  name: string;
  color: string;
  total: number;
}

// The slice under the pointer: each one says its number. Between two slices and in the middle there is none.
function sliceAt({ target }: PointerEvent) {
  const slice = (target as SVGElement).dataset.slice;
  return slice === undefined ? null : Number(slice);
}

// Share of spending per category: a ring of rounded segments with small gaps, the total in the middle.
// A category that gave back more savings than it took has no slice.
// data: [{ name, color (hex of the category), total }]
export default function CategoryDonut({ data, total }: { data: DonutSlice[]; total: number }) {
  const { t } = useTranslation();
  const grows = useGrowsIn('dashboard-donut');
  const parts = data.filter((slice) => slice.total > 0);
  const readings = parts.map((slice) => ({
    title: slice.name,
    rows: [{ name: formatShare(slice.total, total), value: formatVnd(slice.total), color: slice.color }],
  }));
  const { at, props } = useCursor(readings, { pointAt: sliceAt });

  return (
    <div className={styles.donut} aria-label={t('dashboard.donutLabel', { total: formatVnd(total) })} {...props}>
      <svg className={grows ? styles.grows : undefined} viewBox="0 0 100 100" aria-hidden="true">
        {ringSlices(parts.map((slice) => slice.total)).map(({ d, corner }, index) => (
          <path
            key={index}
            data-slice={index}
            className={at !== null && at !== index ? styles.other : undefined}
            d={d}
            fillRule="evenodd"
            style={{ fill: parts[index]!.color, stroke: parts[index]!.color, strokeWidth: corner * 2 }}
          />
        ))}
      </svg>
      <div className={styles.donutCenter}>
        <strong>{formatCompactVnd(total)}</strong>
        <span>{t('common.totalExpense')}</span>
      </div>
      {at !== null && <ChartCard {...readings[at]!} />}
    </div>
  );
}
