import { useTranslation } from 'react-i18next';
import { adminStats } from '../data/queries.ts';
import { useAnswer } from '../data/useAnswer.ts';
import { useDialogs } from '../hooks/useDialogs.ts';
import { lazyDialogs } from '../components/Dialog/lazyDialogs.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import AdminStats from './admin/AdminStats.tsx';
import LogPart from './admin/LogPart.tsx';
import SitePart from './admin/SitePart.tsx';
import UserList from './admin/UserList.tsx';

const AdminDialogs = lazyDialogs(() => import('./admin/AdminDialogs.tsx'));

// The Admin page (only an admin gets here, see AdminRoute, and the API refuses everybody else): the accounts, of which each opens what
// can be done with it, the site as a whole, its numbers, and what admins have done
export default function AdminPage() {
  const { t } = useTranslation();
  const stats = useAnswer(adminStats);
  const dialogs = useDialogs();
  const subtitle = (count: number, today: number) => `${t('admin.accounts', { count })} ${t('admin.seenToday', { count: today })}`;
  const head = (
    <PageHeader
      object="shield"
      title={t('nav.admin')}
      subtitle={stats.data && subtitle(stats.data.totalUsers, stats.data.seenToday)}
      subtitleReserve={stats.data ? undefined : subtitle(10, 10)}
    />
  );

  return (
    <Page head={head}>
      <UserList onOpen={(user) => dialogs.open('user', { user })} />
      <SitePart onMessage={() => dialogs.open('announcement')} />
      <AdminStats stats={stats} />
      <LogPart />
      <AdminDialogs dialogs={dialogs} />
    </Page>
  );
}
