import type { Dialogs } from '../../hooks/useDialogs.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import RecoveryCodeDialog from '../settings/RecoveryCodeDialog.tsx';

export default function ReminderDialogs({ dialogs }: { dialogs: Dialogs }) {
  return <OpenDialogs dialogs={dialogs} code={(_what, close) => <RecoveryCodeDialog onClose={close} />} />;
}
