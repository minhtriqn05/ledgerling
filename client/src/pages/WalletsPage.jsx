import { useState } from 'react';
import Page from '../components/Page/Page.jsx';
import WalletDialogs from './wallets/WalletDialogs.jsx';
import WalletList from './wallets/WalletList.jsx';
import WalletsHeader from './wallets/WalletsHeader.jsx';
import { useWallets } from './wallets/useWallets.js';

// The wallets as cards (every user has Cash), the wallets that are archived, and the history of the transfers.
// A transfer moves money between two wallets and is not income or expense.
export default function WalletsPage() {
  const data = useWallets();
  const [dialog, setDialog] = useState(null); // the open dialog, see WalletDialogs

  return (
    <Page tight>
      <WalletsHeader data={data} onOpen={setDialog} />
      <WalletList data={data} onOpen={setDialog} />
      <WalletDialogs dialog={dialog} data={data} onClose={() => setDialog(null)} />
    </Page>
  );
}
