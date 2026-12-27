import { useTranslation } from 'react-i18next';
import { useDialogs } from '../hooks/useDialogs.ts';
import Button from '../components/Button/Button.tsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import RuleList from './recurring/RuleList.tsx';
import { useRules } from './recurring/useRules.ts';

const RuleDialogs = lazyDialogs(() => import('./recurring/RuleDialogs.tsx'));

// The user's weekly and monthly rules. A rule creates real transactions by itself when they are due.
export default function RecurringPage() {
  const { t } = useTranslation();
  const recurring = useRules();
  const dialogs = useDialogs();
  const ready = !recurring.loading && !recurring.error;

  return (
    <Page>
      <PageHeader
        icon="repeat"
        title={t('nav.recurring')}
        subtitle={ready ? t('recurring.count', { count: recurring.rules.length }) : undefined}
        subtitleReserve={ready ? undefined : t('recurring.count', { count: 10 })}
      >
        <Button needsNetwork icon="plus" onClick={() => dialogs.open('form', { rule: null })} disabled={!ready}>
          {t('recurring.add')}
        </Button>
      </PageHeader>

      <RuleList recurring={recurring} onOpen={dialogs.open} />
      <RuleDialogs dialogs={dialogs} categories={recurring.categories} wallets={recurring.wallets} />
    </Page>
  );
}
