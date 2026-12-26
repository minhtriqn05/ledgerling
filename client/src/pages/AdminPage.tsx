import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { adminStats } from '../data/queries.ts';
import { useAnswer } from '../data/useAnswer.ts';
import Button from '../components/Button/Button.tsx';
import Card, { CardHeader } from '../components/Card/Card.tsx';
import ErrorState from '../components/ErrorState/ErrorState.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import SrOnly from '../components/SrOnly/SrOnly.tsx';
import AdminStats from './admin/AdminStats.tsx';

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
        <CardHeader title={t('admin.users.title')} subtitle={t('admin.users.pageText')}>
          <Button variant="secondary" onClick={() => navigate('/admin/users')}>
            {t('admin.users.manage')}
          </Button>
        </CardHeader>
      </Card>
    </Page>
  );
}
