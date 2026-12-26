import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.tsx';
import { useThemeChoice } from '../../hooks/useThemeChoice.ts';
import { LANGUAGES } from '../../i18n/languages.ts';
import { filterCommands, pageCommands, transactionPath } from '../../utils/commands.ts';
import { formatDate } from '../../utils/format.ts';
import { formatTransactionAmount, transactionTitle } from '../../utils/transactionKinds.ts';
import type { PaletteCommand } from './paletteCommand.ts';
import { useThings } from './useThings.ts';
import { useTransactionSearch } from './useTransactionSearch.ts';
import { useTypedCommands } from './useTypedCommands.ts';

interface CommandsOptions {
  mode: 'all' | 'language';
  query: string;
  onQuickAdd: (text?: string) => void;
  onChangeLanguage: () => void;
}

// The rows of the command palette for what is typed, and the state of the search for transactions: { items, search }.
// mode: 'all' (the pages, the actions and the transactions found) or 'language' (the languages).
// Every row has a run(); keepOpen means that the palette stays open after it.
export function useCommands({ mode, query, onQuickAdd, onChangeLanguage }: CommandsOptions) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toggle } = useThemeChoice();
  const typed = mode === 'all' ? query : '';
  const search = useTransactionSearch(typed);
  const things = useThings(typed);
  const answers = useTypedCommands(typed, onQuickAdd);

  const languages: PaletteCommand[] = LANGUAGES.map((language) => ({
    id: `language:${language.code}`,
    group: 'languages',
    icon: 'globe',
    label: language.name,
    lang: language.code,
    hint: language.short,
    checked: language.code === i18n.resolvedLanguage,
    run: () => i18n.changeLanguage(language.code),
  }));
  // A page always has its path
  const pages: PaletteCommand[] = pageCommands(user, t).map((command) => ({ ...command, run: () => navigate(command.path!) }));
  const actions: PaletteCommand[] = [
    { id: 'action:add', group: 'actions', icon: 'plus', label: t('quickAdd.title'), also: t('transactions.add'), run: () => onQuickAdd() },
    { id: 'action:theme', group: 'actions', icon: 'moon', label: t('commandPalette.toggleTheme'), run: toggle },
    { id: 'action:language', group: 'actions', icon: 'globe', label: t('commandPalette.changeLanguage'), run: onChangeLanguage, keepOpen: true },
  ];
  const found: PaletteCommand[] = search.items.map((transaction) => ({
    id: `transaction:${transaction._id}`,
    group: 'transactions',
    icon: 'transactions',
    label: transactionTitle(t, transaction),
    detail: `${formatDate(transaction.date)} · ${formatTransactionAmount(transaction)}`,
    run: () => navigate(transactionPath(transaction)),
  }));

  // What was typed as a sum or as a new transaction is meant, whatever else has the same words. After it:
  // The best match first, then the rest of its group, then the next group: a group has one heading, and the arrow keys
  // go down the list as it is on screen
  const known = mode === 'language' ? languages : [...pages, ...actions, ...things];
  const ranked = [...answers, ...filterCommands(known, query), ...found];
  const groups = [...new Set(ranked.map((command) => command.group))];
  return { items: groups.flatMap((group) => ranked.filter((command) => command.group === group)), search };
}
