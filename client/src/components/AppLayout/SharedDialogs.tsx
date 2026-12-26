import { AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import CommandPalette from '../CommandPalette/CommandPalette.tsx';
import OpenDialogs from '../Dialog/OpenDialogs.tsx';
import QuickAddDialog from '../QuickAdd/QuickAddDialog.tsx';
import ShortcutsDialog from '../QuickAdd/ShortcutsDialog.tsx';
import SessionExpiredDialog from '../SessionExpiredDialog/SessionExpiredDialog.tsx';

// The dialogs every signed-in page shares (useSharedDialogs), and "Session expired"
export default function SharedDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { sessionExpired } = useAuth();
  return (
    <>
      <OpenDialogs
        dialogs={dialogs}
        quickAdd={({ line }: { line?: string }, close) => <QuickAddDialog line={line} onClose={close} />}
        shortcuts={(_, close) => <ShortcutsDialog onClose={close} />}
        palette={(_, close) => <CommandPalette onClose={close} onQuickAdd={(line) => dialogs.open('quickAdd', { line })} />}
      />
      <AnimatePresence>{sessionExpired && <SessionExpiredDialog key="session" />}</AnimatePresence>
    </>
  );
}
