import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { allCategories, allDebts, allWallets } from '../../data/queries.ts';
import { useAnswer, useChoices } from '../../data/useAnswer.ts';
import { formatVnd } from '../../utils/format.ts';
import type { PaletteCommand } from './paletteCommand.ts';

// The user's own things that have a name: categories, wallets and the people of the debts. A category or a wallet opens its
// transactions, a person the debts. They come as soon as somebody types: the list of all pages needs none of them.
export function useThings(typed: string): PaletteCommand[] {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const enabled = typed.trim() !== '';
  const categories = useChoices(allCategories, { enabled }).data ?? [];
  const wallets = useChoices(allWallets, { enabled }).data ?? [];
  const debts = useAnswer(allDebts, { enabled }).data ?? [];
  if (!enabled) return [];

  return [
    ...categories.map(({ _id, name }) => ({
      id: `category:${_id}`,
      group: 'categories',
      icon: 'categories' as const,
      label: name,
      run: () => navigate(`/transactions?category=${_id}`),
    })),
    ...wallets.map(({ _id, name, balance }) => ({
      id: `wallet:${_id}`,
      group: 'wallets',
      icon: 'wallet' as const,
      label: name,
      detail: formatVnd(balance),
      run: () => navigate(`/transactions?wallet=${_id}`),
    })),
    ...debts.map(({ _id, person, kind, remaining, status }) => ({
      id: `debt:${_id}`,
      group: 'people',
      icon: 'debt' as const,
      label: person,
      detail: `${t(`debts.kind.${kind}`)} · ${formatVnd(remaining)}`,
      run: () => navigate(status === 'open' ? '/debts' : `/debts?show=${status}`),
    })),
  ];
}
