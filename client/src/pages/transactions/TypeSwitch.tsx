import { useTranslation } from 'react-i18next';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.tsx';

// "Expense | Income" on top of the form of a transaction and of a recurring rule. value: 'expense' or 'income'.
// Another type has other categories, so the form empties the chosen one in onChange(type). A click on the type that is
// already chosen is no change, and must not cost the user their choice.
interface TypeSwitchProps {
  value: 'expense' | 'income';
  onChange: (type: 'expense' | 'income') => void;
  disabled: boolean;
}

export default function TypeSwitch({ value, onChange, disabled }: TypeSwitchProps) {
  const { t } = useTranslation();
  const choose = (type: TypeSwitchProps['value']) => type !== value && onChange(type);
  const options = [
    { value: 'expense' as const, label: t('common.expense'), tone: 'expense' as const },
    { value: 'income' as const, label: t('common.income'), tone: 'income' as const },
  ];
  return <SegmentedControl block label={t('common.type')} options={options} value={value} onChange={choose} disabled={disabled} />;
}
