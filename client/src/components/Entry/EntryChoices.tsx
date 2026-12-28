import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { addDays } from '../../utils/datePicker.ts';
import { formatDayShort, toDateInput, todayInput } from '../../utils/vnDate.ts';
import Chip, { ChipRow } from '../Chip/Chip.tsx';
import DatePicker from '../DatePicker/DatePicker.tsx';
import FieldGroup from '../Form/FieldGroup.tsx';
import Hint from '../Form/Hint.tsx';
import { isPayment, isUsual } from './entryKinds.ts';
import type { Entry } from './useEntry.ts';

// The rows of chips of the entry sheet: which goal, which wallet, which day

export function GoalChoice({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, goals, data, change, saving } = entry;
  const isEmpty = goals.length === 0;
  return (
    <FieldGroup name="goalId" label={t(fields.kind === 'withdraw' ? 'entry.fromGoal' : 'entry.toGoal')}>
      {isEmpty && (
        <Hint>{data.goals.loading ? t('goals.loading') : <Trans i18nKey="entry.noGoals" components={{ a: <Link to="/savings" /> }} />}</Hint>
      )}
      {!isEmpty && (
        <ChipRow>
          {goals.map(({ _id, name }) => (
            <Chip key={_id} chosen={_id === fields.goalId} disabled={saving} onClick={() => change({ goalId: _id, walletId: undefined })}>
              {name}
            </Chip>
          ))}
        </ChipRow>
      )}
    </FieldGroup>
  );
}

const WALLET_LABELS: Partial<Record<string, string>> = { deposit: 'entry.fromWallet', withdraw: 'entry.backToWallet' };

// While there are no wallets (they load, or could not be loaded) it is left out, and the server uses the default wallet
export function WalletChoice({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, wallets, goal, change, saving } = entry;
  const { kind, walletId } = fields;
  if (wallets.length === 0) return kind === 'withdraw' && goal ? <Hint>{t('goals.nothingToWithdraw')}</Hint> : null;
  const limit = wallets.find(({ _id }) => _id === walletId)?.limit;
  return (
    <FieldGroup name="walletId" label={t(WALLET_LABELS[kind] ?? 'wallets.wallet')}>
      <ChipRow>
        {wallets.map(({ _id, name }) => (
          <Chip key={_id} chosen={_id === walletId} disabled={saving} onClick={() => change({ walletId: _id })}>
            {name}
          </Chip>
        ))}
      </ChipRow>
      {/* A new account has nothing in its wallets yet: here is where to say what there is */}
      {kind === 'deposit' && limit === 0 && (
        <Hint>
          <Trans i18nKey="goals.depositNothing" components={{ a: <Link to="/wallets" /> }} />
        </Hint>
      )}
    </FieldGroup>
  );
}

// Nearly everything is written down on its own day or the day after. Savings and debts have happened already, and nobody pays a debt
// back before it began.
export function DayChoice({ entry }: { entry: Entry }) {
  const { t } = useTranslation();
  const { fields, debt, change, saving } = entry;
  const { date, kind } = fields;
  const today = todayInput();
  const yesterday = addDays(today, -1);
  const isOther = date !== today && date !== yesterday;
  return (
    <FieldGroup name="date" label={t('common.date')}>
      <ChipRow>
        <Chip chosen={date === today} disabled={saving} onClick={() => change({ date: today })}>
          {t('datePicker.today')}
        </Chip>
        <Chip chosen={date === yesterday} disabled={saving} onClick={() => change({ date: yesterday })}>
          {t('common.yesterday')}
        </Chip>
        <DatePicker
          chip={{ label: isOther ? formatDayShort(date) : t('entry.otherDay'), chosen: isOther }}
          value={date}
          min={isPayment(kind) && debt ? toDateInput(debt.date) : undefined}
          max={isUsual(kind) ? undefined : today}
          onChange={(day) => change({ date: day })}
          disabled={saving}
        />
      </ChipRow>
    </FieldGroup>
  );
}
