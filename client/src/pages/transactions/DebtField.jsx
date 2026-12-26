import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import Hint from '../../components/Form/Hint.jsx';
import RetryHint from '../../components/Form/RetryHint.jsx';
import SelectField from '../../components/Form/SelectField.jsx';
import { formatVnd } from '../../utils/format.js';

// Which debt a payment is for, how much it can be at most and where its interest goes. Any other transaction has no debt
// to choose. payment: from useDebtPayment. value and onChange hold the id of the debt.
export default function DebtField({ payment, value, onChange, disabled }) {
  const { t } = useTranslation();
  const { kind, debts, loading, error, reload, max } = payment;

  if (!kind) return null;
  if (loading) return <Hint>{t('transactions.debt.loading')}</Hint>;
  if (error) return <RetryHint onRetry={reload}>{t('transactions.debt.loadFailed')}</RetryHint>;
  if (debts.length === 0) {
    return (
      <Hint>
        <Trans i18nKey={`transactions.debt.none.${kind}`} components={{ a: <Link to="/debts" /> }} />
      </Hint>
    );
  }

  return (
    <SelectField
      id="transaction-debt"
      label={t(`transactions.debt.label.${kind}`)}
      value={value}
      options={[
        ...(value ? [] : [{ value: '', label: t('transactions.debt.placeholder') }]),
        ...debts.map((debt) => ({
          value: debt._id,
          label: t('transactions.debt.option', { person: debt.person, amount: formatVnd(debt.remaining) }),
        })),
      ]}
      onChange={onChange}
      disabled={disabled}
    >
      {max !== null && <Hint>{t('transactions.debt.left', { amount: formatVnd(max) })}</Hint>}
      <Hint>{t(`transactions.debt.interest.${kind}`)}</Hint>
    </SelectField>
  );
}
