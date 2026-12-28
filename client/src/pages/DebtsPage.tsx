import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import DebtList from './debts/DebtList.tsx';
import DebtsHeader from './debts/DebtsHeader.tsx';
import { useDebts } from './debts/useDebts.ts';

const DebtDialogs = lazyDialogs(() => import('./debts/DebtDialogs.tsx'));

// Debts ("Vay nợ"): what is still to pay back and to collect, then every debt. New ones and payments are written down in the sheet
// where all money is (components/Entry).
export default function DebtsPage() {
  const debts = useDebts();
  const dialogs = useDialogs();

  return (
    <Page head={<DebtsHeader debts={debts} />}>
      <DebtList debts={debts} onOpen={dialogs.open} />
      <DebtDialogs dialogs={dialogs} />
    </Page>
  );
}
