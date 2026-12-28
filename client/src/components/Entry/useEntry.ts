import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../context/ToastContext.tsx';
import { useSave } from '../../hooks/useSave.ts';
import { chosenIn } from '../../utils/chosen.ts';
import { walletTotals } from '../../utils/wallets.ts';
import { effectOf, isMoneyIn, isPayment, isUsual, type EntryKind } from './entryKinds.ts';
import { mostOf, problemsOf, tooMuch } from './entryProblems.ts';
import { requestOf, type Chosen, type OnShow } from './entryRequests.ts';
import { showSaved } from './savedEffects.ts';
import { useAfterwards } from './useAfterwards.ts';
import { useEntryData, type EntryData } from './useEntryData.ts';
import { useEntryFields, type EntryFields, type EntryStart } from './useEntryFields.ts';

export interface EntryOptions extends EntryStart {
  onShow?: OnShow;
}

const DONE: Record<EntryKind, string> = {
  expense: 'transactions.added',
  income: 'transactions.added',
  deposit: 'goals.moneyAdded',
  withdraw: 'goals.withdrawn',
  borrow: 'debts.added',
  lend: 'debts.added',
  repay: 'debts.repaid',
  collect: 'debts.collectedDone',
};

// What can be used once this is saved, or null while the wallets are not there. A payment takes its interest along.
function usableAfter({ kind, amount, interest }: EntryFields, { wallets }: EntryData, own: EntryStart['transaction']) {
  if (wallets.length === 0) return null;
  const more = Number(amount) + (isPayment(kind) ? Number(interest) : 0);
  return walletTotals(wallets).available + (isMoneyIn(kind) ? more : -more) - effectOf(own);
}

// The state of the entry sheet: what is chosen (useEntryFields.ts), what is wrong with it, what will be left, and saving it.
// needsNetwork: a usual income or expense can wait on the device, everything else asks the API.
export function useEntry({ onShow, ...start }: EntryOptions, onClose: () => void) {
  const { t } = useTranslation();
  const toast = useToast();
  const saveTheRest = useAfterwards();
  const { saving, away, save } = useSave(onClose);
  const data = useEntryData();
  const [own] = useState(start.transaction);
  const entered = useEntryFields(start, data, saving);
  const { fields, debt, goal, wallets } = entered;
  const { kind } = fields;

  const limits = { debt, own, wallet: wallets.find(({ _id }) => _id === fields.walletId) };
  const isSettled = isPayment(kind) && Number(fields.amount) === debt?.remaining;
  const chosen: Chosen = {
    fields,
    debt,
    goal,
    own,
    category: chosenIn<NonNullable<Chosen['category']>>(data.categories.data, fields.categoryId, own?.category) ?? undefined,
    wallet: data.wallets.find(({ _id }) => _id === fields.walletId),
  };

  function submit() {
    const { send, show } = requestOf(chosen, onShow);
    const letLeavesFall = own ? undefined : showSaved(document.querySelector('[data-save]'), goal?._id);
    save(async () => {
      const { waiting, completed } = await send();
      if (waiting) toast.success(t('outbox.kept'));
      else if (own) toast.success(t('transactions.updated'));
      else toast.success(isSettled ? t('entry.settled', { person: debt!.person }) : t(DONE[kind]));
      if (isSettled || (completed && !goal?.completed)) void letLeavesFall?.();
      await saveTheRest(chosen);
    }, show);
  }

  return {
    ...entered,
    data,
    own,
    wallet: chosen.wallet,
    most: isPayment(kind) ? mostOf(limits) : (limits.wallet?.limit ?? Infinity),
    refusal: tooMuch(t, fields, limits),
    problems: problemsOf(t, fields, limits),
    left: usableAfter(fields, data, own),
    needsNetwork: !isUsual(kind) || Boolean(fields.repeat) || fields.saveTemplate,
    submit,
    save,
    saving,
    away,
  };
}
export type Entry = ReturnType<typeof useEntry>;
