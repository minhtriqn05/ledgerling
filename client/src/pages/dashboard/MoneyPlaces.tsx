import { useTranslation } from 'react-i18next';
import { allWallets } from '../../data/queries.ts';
import { useAnswer } from '../../data/useAnswer.ts';
import WalletSection from '../wallets/WalletSection.tsx';

// "Where the money is": the wallets in use. A press on one shows its transactions.
export default function MoneyPlaces() {
  const { t } = useTranslation();
  return <WalletSection title={t('dashboard.moneyPlaces')} wallets={useAnswer(allWallets)} slides />;
}
