import { useTranslation } from 'react-i18next';
import { formatMonthChosen, shiftMonth } from '../../utils/vnDate.ts';
import PeriodPicker, { type PeriodPickerProps } from '../PeriodPicker/PeriodPicker.tsx';

interface MonthPickerProps extends Pick<PeriodPickerProps, 'as'> {
  month: string;
  onChange: (month: string) => void;
}

// The month of a page. month is "YYYY-MM"; onChange gets the new "YYYY-MM".
export default function MonthPicker({ month, onChange, as }: MonthPickerProps) {
  const { t } = useTranslation();
  return (
    <PeriodPicker
      as={as}
      name={formatMonthChosen(month)}
      previousLabel={t('picker.previousMonth')}
      nextLabel={t('picker.nextMonth')}
      onStep={(step) => onChange(shiftMonth(month, step))}
    />
  );
}
