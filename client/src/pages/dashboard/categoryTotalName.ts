import type { TFunction } from 'i18next';
import type { Summary } from '../../api/types.ts';

// The name of a category in a list of what was spent on each one. The money set aside is in a category of the app itself, so that
// one has the app's name for it in the user's language. t: from useTranslation().
export const categoryTotalName = (t: TFunction, { type, name }: Pick<Summary['expenseByCategory'][number], 'type' | 'name'>) =>
  type === 'saving' ? t('transactions.label.saving') : name;
