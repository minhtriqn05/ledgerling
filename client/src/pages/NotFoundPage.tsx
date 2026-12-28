import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import Button from '../components/Button/Button.tsx';
import FullPageMessage from '../components/FullPageMessage/FullPageMessage.tsx';
import Page from '../components/Page/Page.tsx';
import PageGrid from '../components/PageGrid/PageGrid.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import PageSection from '../components/PageSection/PageSection.tsx';

// Shown for every address that no route matches (see the path="*" route in App.tsx). Somebody who is signed in still has the menu, and
// finds all the pages below; a visitor is led to the landing page, because the Dashboard would only ask for a password.
export default function NotFoundPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();

  if (!user) {
    return (
      <FullPageMessage title={t('notFound.title')} text={t('notFound.text')}>
        <Button variant="light" icon="chevronLeft" onClick={() => navigate('/welcome')}>
          {t('nav.toWelcome')}
        </Button>
      </FullPageMessage>
    );
  }

  const head = (
    <PageHeader object="compass" title={t('notFound.title')} subtitle={t('notFound.text')}>
      <Button variant="light" icon="chevronLeft" onClick={() => navigate('/')}>
        {t('notFound.goToDashboard')}
      </Button>
    </PageHeader>
  );
  return (
    <Page head={head}>
      <PageSection title={t('notFound.otherPages')}>
        <PageGrid all />
      </PageSection>
    </Page>
  );
}
