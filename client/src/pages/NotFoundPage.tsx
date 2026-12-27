import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.tsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import FullPageMessage from '../components/FullPageMessage/FullPageMessage.tsx';
import Button from '../components/Button/Button.tsx';

// Shown for every address that no route matches (see the path="*" route in App.tsx). It offers a page this person can open.
export default function NotFoundPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  useDocumentTitle(t('notFound.title'));

  return (
    <FullPageMessage
      code="404"
      title={t('notFound.title')}
      text={t('notFound.text')}
    >
      {user ? (
        <Button icon="dashboard" onClick={() => navigate('/')}>
          {t('notFound.goToDashboard')}
        </Button>
      ) : (
        <Button icon="home" onClick={() => navigate('/welcome')}>
          {t('nav.toWelcome')}
        </Button>
      )}
    </FullPageMessage>
  );
}
