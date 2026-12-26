import { useDialogs } from '../hooks/useDialogs.js';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import WalletList from './wallets/WalletList.jsx';
import WalletsHeader from './wallets/WalletsHeader.jsx';
import { useWallets } from './wallets/useWallets.js';

const WalletDialogs = lazyDialogs(() => import('./wallets/WalletDialogs.jsx'));

// The wallets as cards (every user has Cash), the wallets that are archived, and the history of the transfers.
// A transfer moves money between two wallets and is not income or expense.
export default function WalletsPage() {
  const data = useWallets();
  const dialogs = useDialogs();

  return (
    <Page tight>
      <WalletsHeader data={data} onOpen={dialogs.open} />
      <WalletList data={data} onOpen={dialogs.open} />
      <WalletDialogs dialogs={dialogs} data={data} />
    </Page>
  );
}
