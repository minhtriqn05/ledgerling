import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import SelectField from '../../components/Form/SelectField.tsx';

interface DebtCategoryFieldProps {
  categories: Category[];
  value: string | undefined;
  onChange: (categoryId: string) => void;
  disabled: boolean;
}

// The debt category of a debt or of a payment. Every account has one of each kind, so there is only something to choose
// when the user made another one. The other props are those of Select.
export default function DebtCategoryField({ categories, ...select }: DebtCategoryFieldProps) {
  const { t } = useTranslation();
  if (categories.length < 2) return null;
  const options = categories.map((category) => ({ value: category._id, label: category.name }));
  return <SelectField label={t('common.category')} options={options} {...select} />;
}
