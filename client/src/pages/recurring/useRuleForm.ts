import { useTranslation } from 'react-i18next';
import { createRecurringRule, updateRecurringRule } from '../../api/recurring.ts';
import type { BodyOf, CategorySummary, RecurringRule, Wallet, WalletSummary } from '../../api/types.ts';
import { seenVersion } from '../../api/versions.ts';
import { savedIn } from '../../data/patch.ts';
import { allRules } from '../../data/queries.ts';
import { useDraftFields } from '../../hooks/useDraft.ts';
import { useSave } from '../../hooks/useSave.ts';
import { chosenIn } from '../../utils/chosen.ts';
import { toDateInput, todayInput } from '../../utils/vnDate.ts';
import { defaultWalletId } from '../../utils/wallets.ts';
import type { CategoriesAnswer } from '../transactions/CategoriesOfType.tsx';

// The fields of the rule that is edited, or of a new one: a monthly expense that starts today
const startFields = (rule: RecurringRule | null) => ({
  type: rule?.category.type ?? 'expense',
  amount: rule ? String(rule.amount) : '', // digits only
  categoryId: rule?.category._id ?? '',
  walletId: rule?.wallet?._id,
  frequency: rule?.frequency ?? 'monthly',
  startDate: rule ? toDateInput(rule.startDate) : todayInput(),
  endDate: rule?.endDate ? toDateInput(rule.endDate) : '', // '' = the rule has no end
  note: rule?.note ?? '',
});

// The state of RuleFormDialog: the fields, their checks and the request.
// change({ amount: '5000' }) changes one or more fields. onSaved(rule) receives the rule returned by the API. The rule is in
// the list at once; the API works out its next run, and with that its place in the list.
export type RuleFields = ReturnType<typeof startFields>;

interface RuleFormOptions {
  rule: RecurringRule | null;
  categories: CategoriesAnswer;
  wallets: Wallet[];
  onSaved: (saved: RecurringRule) => void;
}

export function useRuleForm({ rule, categories, wallets, onSaved }: RuleFormOptions) {
  const { t } = useTranslation();
  const { saving, away, save } = useSave(onSaved);
  const [chosen, change] = useDraftFields(`rule.${rule?._id ?? 'new'}`, () => startFields(rule), saving);
  // A rule without a wallet of its own uses the default one (the list can arrive later than the dialog)
  const fields = { ...chosen, walletId: chosen.walletId ?? defaultWalletId(wallets) };
  const category = chosenIn<CategorySummary>(categories.data, fields.categoryId, rule?.category);
  const wallet = chosenIn<WalletSummary>(wallets, fields.walletId, rule?.wallet);
  const problems = {
    amount: Number(fields.amount) ? '' : t('form.enterAmount'),
    categoryId: category ? '' : t('form.chooseCategory'),
    // Same format, so comparing the strings compares the days
    endDate: fields.endDate && fields.endDate <= fields.startDate ? t('recurring.endAfterStart') : '',
  };

  function submit() {
    const { categoryId, walletId, amount, note, frequency, startDate, endDate } = fields;
    const data: BodyOf<'POST /recurring'> = {
      categoryId, amount: Number(amount), note: note.trim(), frequency, startDate, endDate: endDate || null,
    };
    if (walletId) data.walletId = walletId;
    // The chips only offer the categories of an income or an expense
    const shown = { active: true, ...rule, ...data, category: category as RecurringRule['category'], wallet: wallet ?? undefined, ended: false };
    const { send, show } = savedIn<RecurringRule>(allRules.key, shown, () =>
      rule ? updateRecurringRule(rule._id, { ...data, version: seenVersion(rule) }) : createRecurringRule(data)
    );
    save(send, show);
  }

  return { fields, change, problems, submit, saving, away };
}
