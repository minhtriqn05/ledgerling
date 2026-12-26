import { AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext.jsx';
import CommandPalette from '../CommandPalette/CommandPalette.jsx';
import QuickAddDialog from '../QuickAdd/QuickAddDialog.jsx';
import ShortcutsDialog from '../QuickAdd/ShortcutsDialog.jsx';
import SessionExpiredDialog from '../SessionExpiredDialog/SessionExpiredDialog.jsx';

// The dialogs every signed-in page shares (open, show and hide come from useSharedDialogs), and "Session expired".
// onAdded() runs after Quick add saved a transaction.
export default function SharedDialogs({ open, show, hide, onAdded }) {
  const { sessionExpired } = useAuth();
  return (
    <AnimatePresence>
      {open.quickAdd && <QuickAddDialog key="quick-add" onSaved={onAdded} onClose={() => hide('quickAdd')} />}
      {open.shortcuts && <ShortcutsDialog key="shortcuts" onClose={() => hide('shortcuts')} />}
      {open.palette && <CommandPalette key="palette" onClose={() => hide('palette')} onQuickAdd={() => show('quickAdd')} />}
      {sessionExpired && <SessionExpiredDialog key="session" />}
    </AnimatePresence>
  );
}
