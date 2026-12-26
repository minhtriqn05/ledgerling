import { useDialogs } from '../hooks/useDialogs.js';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import DebtList from './debts/DebtList.jsx';
import DebtsHeader from './debts/DebtsHeader.jsx';
import { useDebts } from './debts/useDebts.js';

const DebtDialogs = lazyDialogs(() => import('./debts/DebtDialogs.jsx'));

// Debts ("Vay nợ"): money borrowed (Đi vay) and lent (Cho vay). The hero shows what is still to pay back and to collect;
// the cards below, open debts first, each with its button to pay back or collect. A new debt is made here; a payment
// can also be made in Transactions, with a Trả nợ (expense) or Thu nợ (income) category.
export default function DebtsPage() {
  const data = useDebts();
  const dialogs = useDialogs();

  return (
    <Page>
      <DebtsHeader debts={data.debts} onOpen={dialogs.open} />
      <DebtList debts={data.debts} onOpen={dialogs.open} />
      <DebtDialogs dialogs={dialogs} data={data} />
    </Page>
  );
}
