import { useTranslation } from 'react-i18next';
import { allCategories, allWallets } from '../../data/queries.ts';
import { useChoices } from '../../data/useAnswer.ts';
import { useAddAtOnce } from '../../hooks/useAddAtOnce.ts';
import { useOfflineLock } from '../../hooks/useOnline.ts';
import { useSave } from '../../hooks/useSave.ts';
import { amountOf, needsMath } from '../../utils/amountMath.ts';
import { formatDate, formatVnd } from '../../utils/format.ts';
import { parseQuickAdd } from '../../utils/quickAdd.ts';
import { fromDateInput, todayInput } from '../../utils/vnDate.ts';
import { activeWallets, defaultWalletId } from '../../utils/wallets.ts';
import type { PaletteCommand } from './paletteCommand.ts';

const nothing = () => {};

// "350000/3" is a sum: its answer, which goes into Quick add when it is chosen
function useSum(typed: string, onQuickAdd: (text: string) => void): PaletteCommand | null {
  const { t } = useTranslation();
  const amount = needsMath(typed) ? amountOf(typed) : null;
  if (amount === null) return null;
  return {
    id: 'typed:sum',
    group: 'sum',
    icon: 'plus',
    label: `${typed.trim()} = ${formatVnd(amount)}`,
    detail: t('commandPalette.useSum'),
    run: () => onQuickAdd(String(amount)),
  };
}

// "coffee 35k" is a transaction. When its words name a category it is added with one press; otherwise, and without a
// network, Quick add opens with the same words and asks for the rest.
function useLine(typed: string, onQuickAdd: (text: string) => void): PaletteCommand | null {
  const { t, i18n } = useTranslation();
  const { locked } = useOfflineLock();
  const { save } = useSave(nothing);
  const add = useAddAtOnce(save);
  const enabled = /\d/.test(typed);
  const categories = (useChoices(allCategories, { enabled }).data ?? []).filter(({ type }) => type !== 'debt');
  const wallets = activeWallets(useChoices(allWallets, { enabled }).data ?? []);
  if (!enabled) return null;

  const { amount, note, tags, date, categoryId } = parseQuickAdd(typed, { categories, language: i18n.resolvedLanguage });
  if (!amount || !note) return null;
  const category = categories.find(({ _id }) => _id === categoryId);
  const wallet = wallets.find(({ _id }) => _id === defaultWalletId(wallets));
  const parts = [formatVnd(amount), category?.name ?? t('commandPalette.askCategory'), date && formatDate(fromDateInput(date))];

  return {
    id: 'typed:line',
    group: 'add',
    icon: 'plus',
    label: t('commandPalette.addLine', { note }),
    detail: parts.filter(Boolean).join(' · '),
    run() {
      if (!category || locked) return onQuickAdd(typed);
      const entry = { category, wallet, amount, note, tags, date: fromDateInput(date ?? todayInput()) };
      add(entry, t('transactions.added'));
    },
  };
}

// The rows that answer what is typed itself, for the top of the list
export function useTypedCommands(typed: string, onQuickAdd: (text: string) => void) {
  const sum = useSum(typed, onQuickAdd);
  const line = useLine(typed, onQuickAdd);
  return [sum, line].filter((command) => command !== null);
}
