import { useTranslation } from 'react-i18next';
import SegmentedControl from '../../components/SegmentedControl/SegmentedControl.jsx';

// "Expense | Income" on top of the form of a transaction and of a recurring rule. value: 'expense' or 'income'.
// Another type has other categories, so the form empties the chosen one in onChange(type). A click on the type that is
// already chosen is no change, and must not cost the user their choice.
export default function TypeSwitch({ value, onChange, disabled }) {
  const { t } = useTranslation();
  const choose = (type) => type !== value && onChange(type);
  const options = [
    { value: 'expense', label: t('common.expense'), tone: 'expense' },
    { value: 'income', label: t('common.income'), tone: 'income' },
  ];
  return <SegmentedControl block label={t('common.type')} options={options} value={value} onChange={choose} disabled={disabled} />;
}
