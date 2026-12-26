import OpenDialogs from '../../components/Dialog/OpenDialogs.jsx';
import DebtListDialog from './DebtListDialog.jsx';

// The dialog of the Dashboard: debts { kind }, the open debts of one side
export default function DashboardDialogs({ dialogs }) {
  return <OpenDialogs dialogs={dialogs} debts={({ kind }, close) => <DebtListDialog kind={kind} onClose={close} />} />;
}
