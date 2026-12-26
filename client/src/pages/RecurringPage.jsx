import { useTranslation } from 'react-i18next';
import { useDialogs } from '../hooks/useDialogs.js';
import Button from '../components/Button/Button.jsx';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import RuleList from './recurring/RuleList.jsx';
import { useRules } from './recurring/useRules.js';

const RuleDialogs = lazyDialogs(() => import('./recurring/RuleDialogs.jsx'));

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
