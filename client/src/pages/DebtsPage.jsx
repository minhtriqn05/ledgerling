import { useState } from 'react';
import Page from '../components/Page/Page.jsx';
import DebtDialogs from './debts/DebtDialogs.jsx';
import DebtList from './debts/DebtList.jsx';
import DebtsHeader from './debts/DebtsHeader.jsx';
import { useDebts } from './debts/useDebts.js';

// Debts ("Vay nợ"): money borrowed (Đi vay) and lent (Cho vay). The hero shows what is still to pay back and to collect;
// the cards below, open debts first, each with its button to pay back or collect. A new debt is made here; a payment
// can also be made in Transactions, with a Trả nợ (expense) or Thu nợ (income) category.
export default function DebtsPage() {
  const data = useDebts();
  const [dialog, setDialog] = useState(null); // the open dialog, see DebtDialogs

  return (
    <Page>
      <DebtsHeader debts={data.debts} onOpen={setDialog} />
      <DebtList debts={data.debts} onOpen={setDialog} />
      <DebtDialogs dialog={dialog} data={data} onClose={() => setDialog(null)} />
    </Page>
  );
}
