import { useTranslation } from 'react-i18next';
import type { RecurringRule, Wallet } from '../../api/types.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import DeleteRuleDialog from './DeleteRuleDialog.tsx';
import RuleFormDialog from './RuleFormDialog.tsx';
import type { CategoriesAnswer } from './useRules.ts';

interface RuleDialogsProps {
  dialogs: Dialogs;
  categories: CategoriesAnswer;
  wallets: Wallet[];
}

// The dialogs of the Recurring page: form { rule } (null for a new one) and delete { rule }.
// categories: what useAnswer gives for them. wallets: all of the user's.
export default function RuleDialogs({ dialogs, categories, wallets }: RuleDialogsProps) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ rule }: { rule: RecurringRule | null }, close, done) => (
        <RuleFormDialog
          rule={rule}
          categories={categories}
          wallets={wallets}
          onSaved={() => done(t(rule ? 'recurring.updated' : 'recurring.added'))}
          onDelete={() => {
            close();
            dialogs.open('delete', { rule });
          }}
          onClose={close}
        />
      )}
      delete={({ rule }: { rule: RecurringRule }, close, done) => (
        <DeleteRuleDialog rule={rule} onDeleted={() => done(t('recurring.deleted'))} onClose={close} />
      )}
    />
  );
}
