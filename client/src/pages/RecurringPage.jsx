import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '../components/Button/Button.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import RuleDialogs from './recurring/RuleDialogs.jsx';
import RuleList from './recurring/RuleList.jsx';
import { useRules } from './recurring/useRules.js';

// The user's weekly and monthly rules. A rule creates real transactions by itself when they are due.
export default function RecurringPage() {
  const { t } = useTranslation();
  const recurring = useRules();
  const [dialog, setDialog] = useState(null); // the open dialog, see RuleDialogs
  const ready = !recurring.loading && !recurring.error;

  return (
    <Page>
      <PageHeader
        icon="repeat"
        title={t('nav.recurring')}
        subtitle={ready ? t('recurring.count', { count: recurring.rules.length }) : undefined}
        subtitleReserve={ready ? undefined : t('recurring.count', { count: 10 })}
      >
        <Button needsNetwork icon="plus" onClick={() => setDialog({ type: 'form', rule: null })} disabled={!ready}>
          {t('recurring.add')}
        </Button>
      </PageHeader>

      <RuleList recurring={recurring} onOpen={setDialog} />
      <RuleDialogs dialog={dialog} recurring={recurring} onClose={() => setDialog(null)} />
    </Page>
  );
}
