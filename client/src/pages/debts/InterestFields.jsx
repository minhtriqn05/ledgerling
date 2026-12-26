import { useTranslation } from 'react-i18next';
import AmountInput from '../../components/Form/AmountInput.jsx';
import FieldGroup from '../../components/Form/FieldGroup.jsx';
import FieldRow from '../../components/Form/FieldRow.jsx';
import Hint from '../../components/Form/Hint.jsx';
import Select from '../../components/Select/Select.jsx';
import styles from './InterestFields.module.css';

// The interest that was paid or received together with a payment (optional), and the category it goes to. It is never part
// of the payment but a transaction of its own, so it stands in a quiet box of its own.
export default function InterestFields({ borrowed, categories, fields, change, disabled }) {
  const { t } = useTranslation();
  const label = t(borrowed ? 'debts.payment.interestPaid' : 'debts.payment.interestReceived');
  return (
    <div className={styles.box}>
      <FieldGroup label={label}>
        <FieldRow>
          <AmountInput id="payment-interest" aria-label={label} value={fields.interest} onChange={(interest) => change({ interest })} />
          {categories.length > 0 && (
            <Select
              id="payment-interest-category"
              label={t('debts.payment.interestCategory')}
              value={fields.interestCategoryId}
              options={categories.map((category) => ({ value: category._id, label: category.name }))}
              onChange={(interestCategoryId) => change({ interestCategoryId })}
              disabled={disabled}
            />
          )}
        </FieldRow>
        <Hint>{t(borrowed ? 'debts.payment.interestPaidHint' : 'debts.payment.interestReceivedHint')}</Hint>
      </FieldGroup>
    </div>
  );
}
