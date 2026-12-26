import { useTranslation } from 'react-i18next';
import { formatMonth, shiftMonth } from '../../utils/vnDate.js';
import PeriodPicker from '../PeriodPicker/PeriodPicker.jsx';

// The month of a page. month is "YYYY-MM"; onChange gets the new "YYYY-MM".
export default function MonthPicker({ month, onChange }) {
  const { t } = useTranslation();
  return (
    <PeriodPicker
      name={formatMonth(month)}
      previousLabel={t('picker.previousMonth')}
      nextLabel={t('picker.nextMonth')}
      onStep={(step) => onChange(shiftMonth(month, step))}
    />
  );
}
