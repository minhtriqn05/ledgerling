import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseQuickAdd } from '../../utils/quickAdd.js';
import { defaultWalletId } from '../../utils/wallets.js';
import { todayInput } from '../../utils/vnDate.js';

// The text line of Quick add and the fields it fills.
// - text and changeText(text): the line. foundAmount: whether it holds an amount.
// - fields: { amount (digits only), categoryId, walletId, date, note, tags }. wallet: the chosen one.
// - change({ note: 'Lunch' }): what the user types or picks in a field by hand.
export function useQuickFields({ categories, wallets }) {
  const { i18n } = useTranslation();
  const [text, setText] = useState('');
  // What the user typed into a field by hand. A field in here is no longer filled from the text line.
  const [manual, setManual] = useState({});

  const language = i18n.resolvedLanguage;
  const parsed = useMemo(() => parseQuickAdd(text, { categories, language }), [text, categories, language]);

  // Each field: the user's own value if there is one, else what the line says, else the default.
  const fields = {
    amount: parsed.amount ? String(parsed.amount) : '',
    categoryId: parsed.categoryId ?? '',
    walletId: defaultWalletId(wallets),
    date: parsed.date ?? todayInput(),
    note: parsed.note,
    tags: parsed.tags,
    ...manual,
  };
  const wallet = wallets.find((option) => option._id === fields.walletId);

  function changeText(next) {
    setText(next);
    // Emptying the line starts again: the fields go back to their defaults
    if (!next.trim()) setManual({});
  }

  function change(changes) {
    setManual((current) => ({ ...current, ...changes }));
  }

  return { text, changeText, foundAmount: Boolean(parsed.amount), fields, wallet, change };
}
