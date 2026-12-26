import type { Debt } from '../../api/types.ts';
import OpenDialogs from '../../components/Dialog/OpenDialogs.tsx';
import type { Dialogs } from '../../hooks/useDialogs.ts';
import DebtListDialog from './DebtListDialog.tsx';

// The dialog of the Dashboard: debts { kind }, the open debts of one side
export default function DashboardDialogs({ dialogs }: { dialogs: Dialogs }) {
  // The page opens it with the kind of the tile that was pressed
  return <OpenDialogs dialogs={dialogs} debts={(what, close) => <DebtListDialog kind={what.kind as Debt['kind']} onClose={close} />} />;
}
