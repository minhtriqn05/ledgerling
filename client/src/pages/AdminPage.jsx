import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { adminStats } from '../data/queries.js';
import { useAnswer } from '../data/useAnswer.js';
import Button from '../components/Button/Button.jsx';
import Card, { CardHeader } from '../components/Card/Card.jsx';
import ErrorState from '../components/ErrorState/ErrorState.jsx';
import Page from '../components/Page/Page.jsx';
import PageHeader from '../components/PageHeader/PageHeader.jsx';
import SrOnly from '../components/SrOnly/SrOnly.jsx';
import AdminStats from './admin/AdminStats.jsx';

// The Admin page (only an admin gets here, see AdminRoute): the numbers of the site and the way to the table of accounts
// (AdminUsersPage).
export default function AdminPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: stats, loading, error, reload } = useAnswer(adminStats);

  return (
    <Page>
      <PageHeader icon="shield" title={t('nav.admin')} subtitle={t('admin.subtitle')} />
      <SrOnly role="status">{loading && t('common.loading')}</SrOnly>
      {error ? <ErrorState message={error} onRetry={reload} /> : <AdminStats stats={stats} />}
      <Card>
        <CardHeader icon="user" tone="periwinkle" title={t('admin.users.title')} subtitle={t('admin.users.pageText')}>
          <Button variant="secondary" onClick={() => navigate('/admin/users')}>
            {t('admin.users.manage')}
          </Button>
        </CardHeader>
      </Card>
    </Page>
  );
}
