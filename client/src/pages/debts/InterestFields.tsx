import { useTranslation } from 'react-i18next';
import type { Category } from '../../api/types.ts';
import AmountInput from '../../components/Form/AmountInput.tsx';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import Hint from '../../components/Form/Hint.tsx';
import SelectField from '../../components/Form/SelectField.tsx';
import styles from './InterestFields.module.css';

interface InterestFieldsProps {
  borrowed: boolean;
  categories: Category[];
  fields: { interest: string; interestCategoryId?: string };
  change: (changes: { interest?: string; interestCategoryId?: string }) => void;
  disabled: boolean;
}

// The interest that was paid or received together with a payment (optional). It is never part of the payment but a transaction
// of its own, so it stands in a quiet box of its own. The category it goes to is only asked when there is some.
export default function InterestFields({ borrowed, categories, fields, change, disabled }: InterestFieldsProps) {
  const { t } = useTranslation();
  const label = t(borrowed ? 'debts.payment.interestPaid' : 'debts.payment.interestReceived');
  return (
    <div className={styles.box}>
      <FieldGroup name="interest" label={label}>
        <AmountInput aria-label={label} value={fields.interest} onChange={(interest) => change({ interest })} />
        <Hint>{t(borrowed ? 'debts.payment.interestPaidHint' : 'debts.payment.interestReceivedHint')}</Hint>
      </FieldGroup>
      {Number(fields.interest) > 0 && categories.length > 0 && (
        <SelectField
          label={t('debts.payment.interestCategory')}
          value={fields.interestCategoryId}
          options={categories.map((category) => ({ value: category._id, label: category.name }))}
          onChange={(interestCategoryId) => change({ interestCategoryId })}
          disabled={disabled}
        />
      )}
    </div>
  );
}
