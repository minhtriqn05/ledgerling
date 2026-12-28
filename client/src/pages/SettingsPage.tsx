import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SETTINGS_SECTIONS } from '../config/settingsSections.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { useDialogs } from '../hooks/useDialogs.ts';
import { useOpensAt } from '../hooks/useOpensAt.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import AccountPart from './settings/AccountPart.tsx';
import AppearancePart from './settings/AppearancePart.tsx';
import AppPart from './settings/AppPart.tsx';
import DataPart from './settings/DataPart.tsx';
import NotificationsPart from './settings/NotificationsPart.tsx';

const SettingsDialogs = lazyDialogs(() => import('./settings/SettingsDialogs.tsx'));

// Settings: everything on one page, one line for each thing that can be changed. An address with a section (/settings/security, see
// config/settingsSections.ts) opens the page at its part.
export default function SettingsPage() {
  const { t } = useTranslation();
  const { section } = useParams();
  // Settings is only for somebody who is signed in, so there is a user
  const user = useAuth().user!;
  const dialogs = useDialogs();
  const part = SETTINGS_SECTIONS.find(({ id }) => id === section)?.part;

  useOpensAt(part && `settings-${part}`);

  return (
    <Page head={<PageHeader object="gear" title={t('nav.settings')} subtitle={user.isDemo ? t('settings.demoNote') : user.email} />}>
      <AppearancePart />
      <AccountPart user={user} onPassword={() => dialogs.open('password')} onCode={() => dialogs.open('code')} />
      <NotificationsPart />
      <DataPart
        user={user}
        onImport={() => dialogs.open('import')}
        onRestore={() => dialogs.open('restore')}
        onDelete={() => dialogs.open('delete')}
      />
      <AppPart />
      <SettingsDialogs dialogs={dialogs} />
    </Page>
  );
}
