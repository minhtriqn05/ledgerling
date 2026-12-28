import { useTranslation } from 'react-i18next';
import { getErrorMessage } from '../../api/client.ts';
import { createRecurringRule } from '../../api/recurring.ts';
import { createTemplate } from '../../api/templates.ts';
import { createTransaction } from '../../api/transactions.ts';
import { useToast } from '../../context/ToastContext.tsx';
import { addDays, addMonths } from '../../utils/datePicker.ts';
import { fromDateInput } from '../../utils/vnDate.ts';
import type { Chosen } from './entryRequests.ts';
import { isMoneyIn, isPayment, isUsual } from './entryKinds.ts';

// The longest name of a template that the API accepts
export const MAX_TEMPLATE_NAME = 40;

// What else is saved with an entry: its interest, the rule that repeats it, the template that is made of it. The entry itself is
// saved by then, so when one of these fails it must not look like the entry failed: a message says which part it was.
export function useAfterwards() {
  const { t } = useTranslation();
  const toast = useToast();

  async function attempt(failed: string, request: () => Promise<unknown>) {
    try {
      await request();
    } catch (err) {
      toast.error(t(failed, { reason: getErrorMessage(err) }));
    }
  }

  return async function saveTheRest({ fields, category, debt }: Chosen) {
    const { kind, amount, walletId, date, repeat, interest, interestCategoryId, saveTemplate, templateName } = fields;
    const note = fields.note.trim();
    if (isPayment(kind) && Number(interest)) {
      const words = t(isMoneyIn(kind) ? 'debts.payment.interestReceivedNote' : 'debts.payment.interestPaidNote', { person: debt!.person });
      const body = { categoryId: interestCategoryId!, amount: Number(interest), walletId, date: fromDateInput(date), note: words };
      await attempt('debts.payment.interestFailed', () => createTransaction(body));
    }
    if (!isUsual(kind)) return;
    const usual = { categoryId: category!._id, amount: Number(amount), note };
    if (repeat) {
      // This one is written down already, so the rule starts with the next one
      const startDate = repeat === 'weekly' ? addDays(date, 7) : addMonths(date, 1);
      await attempt('entry.repeatFailed', () => createRecurringRule({ ...usual, walletId, frequency: repeat, startDate }));
    }
    if (saveTemplate) {
      const name = (templateName.trim() || note || category!.name).slice(0, MAX_TEMPLATE_NAME);
      await attempt('transactions.templateFailed', () => createTemplate({ ...usual, name }));
    }
  };
}
