import { AnimatePresence } from 'motion/react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { Transaction } from '../../api/types.ts';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import CommandPalette from '../CommandPalette/CommandPalette.tsx';
import OpenDialogs from '../Dialog/OpenDialogs.tsx';
import DetailsSheet from '../TransactionDetails/DetailsSheet.tsx';
import EntrySheet from '../Entry/EntrySheet.tsx';
import AvatarDialog from '../../pages/settings/AvatarDialog.tsx';
import type { OnShow } from '../Entry/entryRequests.ts';
import type { EntryOptions } from '../Entry/useEntry.ts';
import MoreSheet from '../More/MoreSheet.tsx';
import LogoutDialog from '../Outbox/LogoutDialog.tsx';
import ProblemsDialog from '../Outbox/ProblemsDialog.tsx';
import ShortcutsDialog from '../QuickAdd/ShortcutsDialog.tsx';
import SessionExpiredDialog from '../SessionExpiredDialog/SessionExpiredDialog.tsx';

// The dialogs every signed-in page shares (useSharedDialogs), and "Session expired"
export default function SharedDialogs({ dialogs }: { dialogs: Dialogs }) {
  const { user, sessionExpired } = useAuth();
  return (
    <>
      <OpenDialogs
        dialogs={dialogs}
        entry={(options: EntryOptions, close) => <EntrySheet {...options} onClose={close} />}
        details={({ transaction, onShow }: { transaction: Transaction; onShow?: OnShow }, close) => (
          <DetailsSheet
            transaction={transaction}
            onEdit={() => {
              close();
              dialogs.open('entry', { transaction, onShow });
            }}
            onClose={close}
          />
        )}
        shortcuts={(_, close) => <ShortcutsDialog onClose={close} />}
        more={(_, close) =>
          user && (
            <MoreSheet
              user={user}
              onPicture={() => {
                close();
                dialogs.open('avatar');
              }}
              onClose={close}
              onLogout={(leave) => dialogs.open('logout', { leave })}
            />
          )
        }
        avatar={(_, close) => user && <AvatarDialog user={user} onClose={close} />}
        problems={(_, close) => <ProblemsDialog onClose={close} />}
        logout={({ leave }: { leave: () => void }, close) => <LogoutDialog onLogout={leave} onClose={close} />}
        palette={(_, close) => (
          <CommandPalette
            onEntry={(options) => dialogs.open('entry', { ...options })}
            onDetails={(transaction) => dialogs.open('details', { transaction })}
            onClose={close}
          />
        )}
      />
      <AnimatePresence>{sessionExpired && <SessionExpiredDialog key="session" />}</AnimatePresence>
    </>
  );
}
