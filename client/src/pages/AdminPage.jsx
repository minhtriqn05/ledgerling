import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getAdminStats } from '../api/admin.js';
import { useLoad } from '../hooks/useLoad.js';
import Button from '../components/Button/Button.jsx';
import Card, { CardHeader } from '../components/Card/Card.jsx';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import LoadingState from '../components/LoadingState/LoadingState.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import AdminStats from './admin/AdminStats.jsx';

// The Admin page (only an admin gets here, see AdminRoute): the numbers of the site and the way to the table of accounts
// (AdminUsersPage).
export default function AdminPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: stats, loading, error, reload } = useLoad(getAdminStats, []);

  return (
    <Page>
      <PageHeader icon="shield" title={t('nav.admin')} subtitle={t('admin.subtitle')} />
      {loading && <LoadingState skeleton="cards" count={3}>{t('common.loading')}</LoadingState>}
      {error && <ErrorState message={error} onRetry={reload} />}
      {stats && <AdminStats stats={stats} />}
      {/* Comes with the numbers: shown under the loading cards, it was pushed down when the numbers and the charts
          arrived (a layout shift of 0.17 on a phone) */}
      {!loading && (
        <Card>
          <CardHeader icon="user" tone="periwinkle" title={t('admin.users.title')} subtitle={t('admin.users.pageText')}>
            <Button variant="secondary" onClick={() => navigate('/admin/users')}>
              {t('admin.users.manage')}
            </Button>
          </CardHeader>
        </Card>
      )}
    </Page>
  );
}
