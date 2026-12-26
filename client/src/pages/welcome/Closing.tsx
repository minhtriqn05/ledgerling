import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Aurora from '../../components/Aurora/Aurora.tsx';
import Icon from '../../components/Icon.tsx';
import shared from './Welcome.module.css';
import styles from './Closing.module.css';

// The last invitation to create an account, for a visitor who is not signed in
export default function Closing() {
  const { t } = useTranslation();

  return (
    <section className={styles.closing} aria-labelledby="welcome-closing">
      <Aurora drifting />
      <div className={styles.closingInner}>
        <h2 id="welcome-closing" className={shared.sectionTitle}>
          {t('welcome.closing.title')}
        </h2>
        <p>{t('welcome.closing.text')}</p>
        <Link to="/register" className={`${shared.cta} ${shared.primary}`}>
          {t('auth.createAnAccount')}
          <Icon name="arrowRight" size={18} />
        </Link>
      </div>
    </section>
  );
}
