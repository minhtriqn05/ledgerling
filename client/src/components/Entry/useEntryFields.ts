import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, Debt, Goal, Transaction } from '../../api/types.ts';
import { useFoundDraft, useKeptDraft, useRestoredNote } from '../../hooks/useDraft.ts';
import { parseQuickAdd } from '../../utils/quickAdd.ts';
import { toDateInput, todayInput } from '../../utils/vnDate.ts';
import { categoriesOf, interestCategories, payableDebts, startWallet, walletChoices } from './entryDefaults.ts';
import { isUsual, kindOfTransaction, type EntryKind } from './entryKinds.ts';
import type { EntryData } from './useEntryData.ts';

// What the sheet opens with. Everything is optional: nothing at all is a new expense of today.
// line: words that were typed somewhere else (the search). transaction: it is edited. onShow(row): see useEntry.ts.
export interface EntryStart {
  kind?: EntryKind;
  line?: string;
  goal?: Goal;
  debt?: Debt;
  walletId?: string;
  transaction?: Transaction;
}

export interface EntryFields {
  kind: EntryKind;
  amount: string; // digits only
  categoryId: string;
  walletId?: string;
  goalId: string;
  debtId: string;
  person: string;
  dueDate: string; // '' = none
  date: string;
  note: string;
  tags: string[];
  repeat: '' | 'weekly' | 'monthly';
  interest: string; // digits only
  interestCategoryId?: string;
  saveTemplate: boolean;
  templateName: string;
}

interface Typed {
  text: string;
  manual: Partial<EntryFields>;
}

const fieldsOf = (transaction: Transaction): Partial<EntryFields> => ({
  kind: kindOfTransaction(transaction),
  amount: String(transaction.amount),
  categoryId: transaction.category._id,
  debtId: transaction.debt?._id ?? '',
  walletId: transaction.wallet?._id,
  date: toDateInput(transaction.date),
  note: transaction.note,
  tags: transaction.tags,
});

function startTyped({ line = '', kind, goal, debt, walletId, transaction }: EntryStart): Typed {
  if (transaction) return { text: '', manual: fieldsOf(transaction) };
  const manual: Partial<EntryFields> = {};
  if (kind && kind !== 'expense') manual.kind = kind;
  if (goal) manual.goalId = goal._id;
  if (debt) manual.debtId = debt._id;
  if (walletId) manual.walletId = walletId;
  return { text: line, manual };
}

// One that was opened for a certain debt or goal, or to lend money, is not the same form as an empty one
const draftOf = ({ transaction, debt, goal, kind }: EntryStart) => `entry.${transaction?._id ?? debt?._id ?? goal?._id ?? kind ?? 'new'}`;

function useTyped(start: EntryStart, saving: boolean) {
  const name = draftOf(start);
  const found = useFoundDraft<Typed>(name);
  const [first] = useState(() => startTyped(start));
  const [typed, setTyped] = useState<Typed>(() => (found && !start.line ? found : first));
  useKeptDraft(name, typed === first ? null : typed, saving);
  useRestoredNote(start.line ? null : found, () => setTyped(first));
  return { typed, setTyped, first };
}

// These mean the same whatever kind of entry it is, so another kind keeps them
const KEPT = ['amount', 'note', 'date', 'tags', 'person', 'dueDate'] as const;

// The line "coffee 35k yesterday #work", the fields it fills, and what was chosen by hand, which wins over the line.
// - fields: what counts now. change({ note: 'Lunch' }) changes one or more by hand, changeKind(kind) the kind of entry.
// - categories, debts, wallets: what can be chosen for this kind. The first category is chosen until somebody chooses, but words
//   that say nothing about a category leave it open: then the form asks.
export function useEntryFields(start: EntryStart, data: EntryData, saving: boolean) {
  const { i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  const { typed, setTyped, first } = useTyped(start, saving);
  const { text, manual } = typed;
  const all = data.categories.data;

  const parsed = useMemo(() => {
    const fits = ({ type }: Category) => (manual.kind ? type === manual.kind : type !== 'debt');
    return parseQuickAdd(text, { categories: (all ?? []).filter(fits), language });
  }, [text, all, language, manual.kind]);

  const guessed = all?.find(({ _id }) => _id === parsed.categoryId);
  const kind: EntryKind = manual.kind ?? (guessed?.type as EntryKind | undefined) ?? 'expense';
  const own = start.transaction;
  const categories = useMemo(() => categoriesOf(kind, all ?? []), [kind, all]);
  const forInterest = useMemo(() => interestCategories(kind, all ?? []), [kind, all]);
  const debts = payableDebts(kind, data.debts.data ?? [], own?.debt?._id);
  const debt = debts.find(({ _id }) => _id === manual.debtId) ?? (own ? undefined : debts[0]);
  const goals = data.goals.data ?? [];
  const goal = goals.find(({ _id }) => _id === manual.goalId) ?? start.goal ?? goals[0];
  const wallets = walletChoices(kind, data.wallets, goal, own?.wallet?._id);
  const isWalletThere = wallets.some(({ _id }) => _id === manual.walletId);

  const fields: EntryFields = {
    amount: parsed.amount ? String(parsed.amount) : '',
    categoryId: parsed.categoryId ?? (parsed.note && isUsual(kind) ? '' : (categories[0]?._id ?? '')),
    person: '',
    dueDate: '',
    date: parsed.date ?? todayInput(),
    note: parsed.note,
    tags: parsed.tags,
    repeat: '',
    interest: '',
    interestCategoryId: forInterest[0]?._id,
    saveTemplate: false,
    templateName: '',
    ...manual,
    kind,
    goalId: goal?._id ?? '',
    debtId: debt?._id ?? '',
    walletId: isWalletThere || own ? manual.walletId : startWallet(kind, wallets, debt),
  };

  function change(changes: Partial<EntryFields>) {
    // A category belongs to one kind: once somebody has chosen it, the words of the line do not change the kind any more
    const pinned = changes.categoryId ? { kind } : undefined;
    setTyped(({ manual: before, ...rest }) => ({ ...rest, manual: { ...before, ...pinned, ...changes } }));
  }

  function changeKind(next: EntryKind) {
    if (next === kind) return;
    const kept = Object.fromEntries(KEPT.filter((name) => name in manual).map((name) => [name, manual[name]]));
    setTyped({ text, manual: { ...kept, kind: next } });
  }

  // An empty line starts again
  const changeText = (next: string) => setTyped(({ manual: before }) => ({ text: next, manual: next.trim() ? before : { kind: before.kind ?? first.manual.kind } }));

  return { text, changeText, fields, change, changeKind, categories, interestCategories: forInterest, debts, debt, goals, goal, wallets };
}
