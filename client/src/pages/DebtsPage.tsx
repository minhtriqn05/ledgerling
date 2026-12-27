import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import DebtList from './debts/DebtList.tsx';
import DebtsHeader from './debts/DebtsHeader.tsx';
import { useDebts } from './debts/useDebts.ts';

const DebtDialogs = lazyDialogs(() => import('./debts/DebtDialogs.tsx'));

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
