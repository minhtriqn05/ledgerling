import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Line } from '../../components/Chart/LinePlot.tsx';
import styles from './ChartNumbers.module.css';
import ReportTable from './ReportTable.tsx';

interface ChartNumbersProps {
  label: string;
  lines: Line[];
  titles: string[];
  format: (value: number) => string;
}

// The numbers of a line chart as a table, folded below it. The rows are only made when somebody opens it.
export default function ChartNumbers({ label, lines, titles, format }: ChartNumbersProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <details className={styles.numbers} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{t('common.chartNumbers')}</summary>
      {open && (
        <ReportTable tight label={label}>
          <thead>
            <tr>
              <th scope="col">{t('common.date')}</th>
              {lines.map(({ name }) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {titles.map((title, index) => (
              <tr key={title}>
                <th scope="row">{title}</th>
                {lines.map(({ name, values }) => {
                  const value = values[index] ?? null;
                  return <td key={name}>{value === null ? '–' : format(value)}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </ReportTable>
      )}
    </details>
  );
}
