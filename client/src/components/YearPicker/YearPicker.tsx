import { useTranslation } from 'react-i18next';
import { MAX_YEAR, MIN_YEAR } from '../../utils/vnDate.ts';
import PeriodPicker from '../PeriodPicker/PeriodPicker.tsx';

// Like MonthPicker, for a whole year. year is "YYYY" (text); onChange gets the new year as "YYYY" text.
export default function YearPicker({ year, onChange }: { year: string; onChange: (year: string) => void }) {
  const { t } = useTranslation();
  const number = Number(year);
  return (
    <PeriodPicker
      name={t('picker.yearName', { year })}
      previousLabel={t('picker.previousYear')}
      nextLabel={t('picker.nextYear')}
      isFirst={number <= MIN_YEAR}
      isLast={number >= MAX_YEAR}
      onStep={(step) => onChange(String(number + step))}
    />
  );
}
