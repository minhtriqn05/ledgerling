import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext.jsx';
import LanguageSwitcher from '../../components/LanguageSwitcher/LanguageSwitcher.jsx';
import Logo from '../../components/Logo/Logo.jsx';
import styles from './WelcomeHeader.module.css';

// The bar at the top, which stays there while the page scrolls: the logo, the language and Log in (or Open app).
export default function WelcomeHeader() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <header className={styles.header}>
      <Link to="/welcome" className={styles.brand}>
        <Logo size={32} turning />
      </Link>
      <div className={styles.headerActions}>
        <LanguageSwitcher />
        {user ? (
          <Link to="/" className={styles.headerLink}>
            {t('welcome.openApp')}
          </Link>
        ) : (
          <Link to="/login" className={styles.headerLink}>
            {t('auth.logIn')}
          </Link>
        )}
      </div>
    </header>
  );
}
