import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import FieldGroup from '../../components/Form/FieldGroup.tsx';
import Hint from '../../components/Form/Hint.tsx';
import RetryHint from '../../components/Form/RetryHint.tsx';
import SelectField from '../../components/Form/SelectField.tsx';
import { formatVnd } from '../../utils/format.ts';
import type { DebtPayment } from './useDebtPayment.ts';

// In the place of the debts, when there is none to choose from
function NoDebts({ payment: { kind, loading, error, reload } }: { payment: DebtPayment }) {
  const { t } = useTranslation();
  if (loading) return <Hint>{t('transactions.debt.loading')}</Hint>;
  if (error) return <RetryHint onRetry={reload}>{t('transactions.debt.loadFailed')}</RetryHint>;
  return (
    <Hint>
      <Trans i18nKey={`transactions.debt.none.${kind}`} components={{ a: <Link to="/debts" /> }} />
    </Hint>
  );
}

// Which debt a payment is for, how much it can be at most and where its interest goes. Any other transaction has no debt
// to choose. payment: from useDebtPayment. value and onChange hold the id of the debt.
interface DebtFieldProps {
  payment: DebtPayment;
  value: string;
  onChange: (debtId: string) => void;
  disabled: boolean;
}

export default function DebtField({ payment, value, onChange, disabled }: DebtFieldProps) {
  const { t } = useTranslation();
  const { kind, debts, max } = payment;

  if (!kind) return null;
  const label = t(`transactions.debt.label.${kind}`);
  if (debts.length === 0) {
    return (
      <FieldGroup name="debtId" label={label}>
        <NoDebts payment={payment} />
      </FieldGroup>
    );
  }

  return (
    <SelectField
      name="debtId"
      label={label}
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
