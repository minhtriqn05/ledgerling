import { useTranslation } from 'react-i18next';
import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import DeleteRuleDialog from './DeleteRuleDialog.jsx';
import RuleFormDialog from './RuleFormDialog.jsx';

// The dialogs of the Recurring page: form { rule } (null for a new one) and delete { rule }.
// categories: what useAnswer gives for them. wallets: all of the user's.
export default function RuleDialogs({ dialogs, categories, wallets }) {
  const { t } = useTranslation();

  return (
    <OpenDialogs
      dialogs={dialogs}
      form={({ rule }, close, done) => (
        <RuleFormDialog
          rule={rule}
          categories={categories}
          wallets={wallets}
          onSaved={() => done(t(rule ? 'recurring.updated' : 'recurring.added'))}
          onClose={close}
        />
      )}
      delete={({ rule }, close, done) => <DeleteRuleDialog rule={rule} onDeleted={() => done(t('recurring.deleted'))} onClose={close} />}
    />
  );
}
