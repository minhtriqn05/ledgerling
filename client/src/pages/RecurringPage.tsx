import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import RecurringHeader from './recurring/RecurringHeader.tsx';
import RuleList from './recurring/RuleList.tsx';
import { useRules } from './recurring/useRules.ts';

const RuleDialogs = lazyDialogs(() => import('./recurring/RuleDialogs.tsx'));

// The user's weekly and monthly rules. A rule creates real transactions by itself when they are due.
export default function RecurringPage() {
  const recurring = useRules();
  const dialogs = useDialogs();

  return (
    <Page head={<RecurringHeader recurring={recurring} />}>
      <RuleList recurring={recurring} onOpen={dialogs.open} />
      <RuleDialogs dialogs={dialogs} categories={recurring.categories} wallets={recurring.wallets} />
    </Page>
  );
}
