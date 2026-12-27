import { useTranslation } from 'react-i18next';
import { allWallets } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import { defaultWalletId } from '../../utils/wallets.ts';
import Hint from './Hint.tsx';

// Which wallet the money goes in or out of where the form does not ask: the rows of a file use the default one
export default function DefaultWalletHint() {
  const { t } = useTranslation();
  const wallets = useAnswer(allWallets).data ?? [];
  const wallet = wallets.find(({ _id }) => _id === defaultWalletId(wallets));
  // The sentence is there from the start, so nothing moves when the name comes
  return <Hint>{t('wallets.goesToDefault', { wallet: wallet?.name ?? '…' })}</Hint>;
}
