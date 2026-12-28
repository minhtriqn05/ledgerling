import { useTranslation } from 'react-i18next';
import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import GoalList from './goals/GoalList.tsx';
import GoalsHeader from './goals/GoalsHeader.tsx';
import { useGoals } from './goals/useGoals.ts';
import WalletSection from './wallets/WalletSection.tsx';

const GoalDialogs = lazyDialogs(() => import('./goals/GoalDialogs.tsx'));

// Savings ("Tiết kiệm"): the goals, each a landscape, and the accounts their money lies in. Money that is set aside stays in its
// account but cannot be used there, until it is taken back.
export default function GoalsPage() {
  const { t } = useTranslation();
  const { goals, wallets } = useGoals();
  const dialogs = useDialogs();

  return (
    <Page head={<GoalsHeader wallets={wallets} />}>
      <GoalList goals={goals} onOpen={dialogs.open} />
      <WalletSection title={t('goals.fromWhere')} wallets={wallets} />
      <GoalDialogs dialogs={dialogs} />
    </Page>
  );
}
