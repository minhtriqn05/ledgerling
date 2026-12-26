import { useTranslation } from 'react-i18next';
import { createRecurringRule, updateRecurringRule } from '../../api/recurring.js';
import { seenVersion } from '../../api/versions.js';
import { savedIn } from '../../data/patch.js';
import { allRules } from '../../data/queries.js';
import { useFields } from '../../hooks/useFields.js';
import { useSave } from '../../hooks/useSave.js';
import { chosenIn } from '../../utils/chosen.js';
import { toDateInput, todayInput } from '../../utils/vnDate.js';
import { defaultWalletId } from '../../utils/wallets.js';

// The fields of the rule that is edited, or of a new one: a monthly expense that starts today
const startFields = (rule) => ({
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
export function useRuleForm({ rule, categories, wallets, onSaved }) {
  const { t } = useTranslation();
  const [chosen, change] = useFields(() => startFields(rule));
  // A rule without a wallet of its own uses the default one (the list can arrive later than the dialog)
  const fields = { ...chosen, walletId: chosen.walletId ?? defaultWalletId(wallets) };
  const { saving, away, save } = useSave(onSaved);
  const category = chosenIn(categories.data, fields.categoryId, rule?.category);
  const wallet = chosenIn(wallets, fields.walletId, rule?.wallet);
  const problems = {
    amount: Number(fields.amount) ? '' : t('form.enterAmount'),
    categoryId: category ? '' : t('form.chooseCategory'),
    // Same format, so comparing the strings compares the days
    endDate: fields.endDate && fields.endDate <= fields.startDate ? t('recurring.endAfterStart') : '',
  };

  function submit() {
    const { categoryId, walletId, amount, note, frequency, startDate, endDate } = fields;
    const data = { categoryId, amount: Number(amount), note: note.trim(), frequency, startDate, endDate: endDate || null };
    if (walletId) data.walletId = walletId;
    const shown = { active: true, ...rule, ...data, category, wallet, ended: false };
    const { send, show } = savedIn(allRules.key, shown, () => (rule ? updateRecurringRule(rule._id, { ...data, version: seenVersion(rule) }) : createRecurringRule(data)));
    save(send, show);
  }

  return { fields, change, problems, submit, saving, away };
}
