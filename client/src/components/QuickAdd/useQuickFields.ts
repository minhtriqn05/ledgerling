import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Category, Wallet } from '../../api/types.ts';
import { useFoundDraft, useKeptDraft, useRestoredNote } from '../../hooks/useDraft.ts';
import { parseQuickAdd } from '../../utils/quickAdd.ts';
import { defaultWalletId } from '../../utils/wallets.ts';
import { todayInput } from '../../utils/vnDate.ts';

interface Fields {
  amount: string;
  categoryId: string;
  walletId: string | undefined;
  date: string;
  note: string;
  tags: string[];
}

interface Typed {
  text: string;
  manual: Partial<Fields>;
}
const DRAFT = 'quickAdd';

// The text line of Quick add and the fields it fills.
// - text and changeText(text): the line. foundAmount: whether it holds an amount.
// - fields: { amount (digits only), categoryId, walletId, date, note, tags }. wallet: the chosen one.
// - change({ note: 'Lunch' }): what the user types or picks in a field by hand.
// line: the text it starts with. saving: that of useSave.
export function useQuickFields({ categories, wallets }: { categories: Category[]; wallets: Wallet[] }, line: string, saving: boolean) {
  const { i18n } = useTranslation();
  const found = useFoundDraft<Typed>(DRAFT);
  const [text, setText] = useState(line || (found?.text ?? ''));
  // What the user typed into a field by hand. A field in here is no longer filled from the text line.
  const [manual, setManual] = useState<Partial<Fields>>(found?.manual ?? {});
  const typed = useMemo(() => (text || Object.keys(manual).length > 0 ? { text, manual } : null), [text, manual]);
  useKeptDraft(DRAFT, typed, saving);
  useRestoredNote(found, () => {
    setText('');
    setManual({});
  });

  const language = i18n.resolvedLanguage;
  const parsed = useMemo(() => parseQuickAdd(text, { categories, language }), [text, categories, language]);

  // Each field: the user's own value if there is one, else what the line says, else the default.
  const fields: Fields = {
    amount: parsed.amount ? String(parsed.amount) : '',
    categoryId: parsed.categoryId ?? '',
    walletId: defaultWalletId(wallets),
    date: parsed.date ?? todayInput(),
    note: parsed.note,
    tags: parsed.tags,
    ...manual,
  };
  const wallet = wallets.find((option) => option._id === fields.walletId);

  function changeText(next: string) {
    setText(next);
    // Emptying the line starts again: the fields go back to their defaults
    if (!next.trim()) setManual({});
  }

  function change(changes: Partial<Fields>) {
    setManual((current) => ({ ...current, ...changes }));
  }

  return { text, changeText, foundAmount: Boolean(parsed.amount), fields, wallet, change };
}
