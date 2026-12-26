import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import FullPageMessage from '../components/FullPageMessage/FullPageMessage.jsx';
import Button from '../components/Button/Button.jsx';

// Shown for every address that no route matches (see the path="*" route in App.jsx). It offers a page this person can open.
export default function NotFoundPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  useDocumentTitle(t('notFound.title'));

  return (
    <FullPageMessage
      code="404"
      icon="alert"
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
