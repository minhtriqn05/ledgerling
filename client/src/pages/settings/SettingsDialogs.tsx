import { allCategories } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import ImportDialog from '../transactions/ImportDialog.tsx';
import DeleteAccountDialog from './DeleteAccountDialog.tsx';
import PasswordDialog from './PasswordDialog.tsx';
import RecoveryCodeDialog from './RecoveryCodeDialog.tsx';
import RestoreDialog from './RestoreDialog.tsx';

function Import({ onClose }: { onClose: () => void }) {
  return <ImportDialog categories={useAnswer(allCategories)} onClose={onClose} />;
}

// The dialogs of the Settings page
export default function SettingsDialogs({ dialogs }: { dialogs: Dialogs }) {
  return (
    <OpenDialogs
      dialogs={dialogs}
      password={(_what, close, done) => <PasswordDialog onChanged={done} onClose={close} />}
      code={(_what, close) => <RecoveryCodeDialog onClose={close} />}
      restore={(_what, close, done) => <RestoreDialog onRestored={done} onClose={close} />}
      import={(_what, close) => <Import onClose={close} />}
      delete={(_what, close) => <DeleteAccountDialog onClose={close} />}
    />
  );
}
