import { AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext.jsx';
import CommandPalette from '../CommandPalette/CommandPalette.jsx';
import OpenDialogs from '../Dialog/OpenDialogs.jsx';
import QuickAddDialog from '../QuickAdd/QuickAddDialog.jsx';
import ShortcutsDialog from '../QuickAdd/ShortcutsDialog.jsx';
import SessionExpiredDialog from '../SessionExpiredDialog/SessionExpiredDialog.jsx';

// The dialogs every signed-in page shares (useSharedDialogs), and "Session expired"
export default function SharedDialogs({ dialogs }) {
  const { sessionExpired } = useAuth();
  return (
    <>
      <OpenDialogs
        dialogs={dialogs}
        quickAdd={(_, close) => <QuickAddDialog onClose={close} />}
        shortcuts={(_, close) => <ShortcutsDialog onClose={close} />}
        palette={(_, close) => <CommandPalette onClose={close} onQuickAdd={() => dialogs.open('quickAdd')} />}
      />
      <AnimatePresence>{sessionExpired && <SessionExpiredDialog key="session" />}</AnimatePresence>
    </>
  );
}
