import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import WalletList from './wallets/WalletList.tsx';
import WalletsHeader from './wallets/WalletsHeader.tsx';
import { useWallets } from './wallets/useWallets.ts';

const WalletDialogs = lazyDialogs(() => import('./wallets/WalletDialogs.tsx'));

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
