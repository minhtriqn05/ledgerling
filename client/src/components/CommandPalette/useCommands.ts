import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { Transaction } from '../../api/types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { latestTransactions } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { useThemeChoice } from '../../hooks/useThemeChoice.ts';
import { LANGUAGES } from '../../i18n/languages.ts';
import { filterCommands, pageCommands } from '../../utils/commands.ts';
import { formatDate } from '../../utils/format.ts';
import { amountTone, formatTransactionAmount } from '../../utils/transactionKinds.ts';
import { categoryName, transactionTitle } from '../../utils/transactionNames.ts';
import type { EntryKind } from '../Entry/entryKinds.ts';
import type { EntryOptions } from '../Entry/useEntry.ts';
import type { PaletteCommand } from './paletteCommand.ts';
import { useThings } from './useThings.ts';
import { useTransactionSearch } from './useTransactionSearch.ts';
import { useTypedCommands } from './useTypedCommands.ts';

// What can be written down, each with a picture of a category; the first ones are offered before anything is typed
const ENTRIES: [EntryKind, string][] = [
  ['expense', 'receipt'], ['income', 'banknote'], ['deposit', 'piggy-bank'], ['repay', 'arrow-out'], ['collect', 'arrow-in'],
  ['borrow', 'arrow-in'], ['lend', 'arrow-out'],
];
const OFFERED = 3;
const LATEST = 4;

// The groups from top to bottom. What was typed as a sum or as a new transaction is meant, whatever else has the same words.
const GROUPS = ['sum', 'add', 'actions', 'pages', 'transactions', 'latest', 'categories', 'wallets', 'people', 'languages'];

interface CommandsOptions {
  mode: 'all' | 'language';
  query: string;
  onEntry: (options: EntryOptions) => void;
  onDetails: (transaction: Transaction) => void;
  onChangeLanguage: () => void;
}

// The transactions as rows: those that were found, or the latest ones
function useRows(onDetails: CommandsOptions['onDetails']) {
  const { t } = useTranslation();
  return (group: string, transactions: Transaction[]): PaletteCommand[] =>
    transactions.map((transaction) => ({
      id: `transaction:${transaction._id}`,
      group,
      category: transaction.category,
      label: transactionTitle(t, transaction),
      // The latest ones are from the last days: what they were for says more than the date
      detail: [group === 'latest' ? categoryName(t, transaction) : formatDate(transaction.date), transaction.wallet?.name].filter(Boolean).join(' · '),
      amount: formatTransactionAmount(transaction),
      incoming: amountTone(transaction) === 'income',
      run: () => onDetails(transaction),
    }));
}

// The rows of the search for what is typed, and the state of the search for transactions: { items, search }.
// mode: 'all' or 'language' (the languages). Before anything is typed there are a few things to do and the latest transactions.
// Every row has a run(); keepOpen means that the search stays open after it.
export function useCommands({ mode, query, onEntry, onDetails, onChangeLanguage }: CommandsOptions) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toggle } = useThemeChoice();
  const rows = useRows(onDetails);
  const typed = mode === 'all' ? query : '';
  const nothingTyped = typed.trim() === '';
  const search = useTransactionSearch(typed);
  const latest = useAnswer(latestTransactions, { enabled: nothingTyped }).data?.items ?? [];
  const things = useThings(typed);
  const answers = useTypedCommands(typed, (line) => onEntry({ line }));

  if (mode === 'language') {
    const languages: PaletteCommand[] = LANGUAGES.map(({ code, name }) => ({
      id: `language:${code}`,
      group: 'languages',
      label: name,
      lang: code,
      checked: code === i18n.resolvedLanguage,
      run: () => i18n.changeLanguage(code),
    }));
    return { items: filterCommands(languages, query), search };
  }

  const entries: PaletteCommand[] = ENTRIES.map(([kind, icon]) => ({
    id: `entry:${kind}`,
    group: 'actions',
    category: { name: '', icon },
    label: t(`commandPalette.entry.${kind}`),
    also: t('entry.title'),
    run: () => onEntry({ kind }),
  }));
  if (nothingTyped) return { items: [...entries.slice(0, OFFERED), ...rows('latest', latest.slice(0, LATEST))], search };

  const actions: PaletteCommand[] = [
    ...entries,
    { id: 'action:theme', group: 'actions', object: 'gear', label: t('commandPalette.toggleTheme'), run: toggle },
    { id: 'action:language', group: 'actions', object: 'gear', label: t('commandPalette.changeLanguage'), run: onChangeLanguage, keepOpen: true },
  ];
  // A page always has its path
  const pages: PaletteCommand[] = pageCommands(user, t).map((command) => ({ ...command, run: () => navigate(command.path!) }));
  const found = [...answers, ...filterCommands([...actions, ...pages, ...things], query), ...rows('transactions', search.items)];
  return { items: GROUPS.flatMap((group) => found.filter((command) => command.group === group)), search };
}
