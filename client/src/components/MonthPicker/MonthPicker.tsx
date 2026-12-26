import { useTranslation } from 'react-i18next';
import { formatMonthTitle, shiftMonth } from '../../utils/vnDate.ts';
import PeriodPicker from '../PeriodPicker/PeriodPicker.tsx';

// The month of a page. month is "YYYY-MM"; onChange gets the new "YYYY-MM".
export default function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  const { t } = useTranslation();
  return (
    <PeriodPicker
      name={formatMonthTitle(month)}
      previousLabel={t('picker.previousMonth')}
      nextLabel={t('picker.nextMonth')}
      onStep={(step) => onChange(shiftMonth(month, step))}
    />
  );
}
