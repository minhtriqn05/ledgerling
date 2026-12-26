import { useTranslation } from 'react-i18next';
import BackButton from '../components/BackButton/BackButton.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import UsersTable from './admin/UsersTable.tsx';

// Admin / Users: the table of accounts, one level below the numbers of the Admin page.
export default function AdminUsersPage() {
  const { t } = useTranslation();

  return (
    <Page>
      <BackButton to="/admin" />
      <PageHeader icon="shield" title={t('admin.users.title')} subtitle={t('admin.users.pageText')} />
      <UsersTable />
    </Page>
  );
}
