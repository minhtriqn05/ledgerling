import { useTranslation } from 'react-i18next';
import { REPO_URL } from '../../config/links.ts';
import LegalLinks from '../../components/LegalLinks/LegalLinks.tsx';
import Logo from '../../components/Logo/Logo.tsx';
import SrOnly from '../../components/SrOnly/SrOnly.tsx';
import styles from './WelcomeFooter.module.css';

// Whose project this is, the legal pages and the code on GitHub
export default function WelcomeFooter() {
  const { t } = useTranslation();

  return (
    <footer className={styles.footer}>
      <Logo size={26} turning />
      <p>{t('welcome.footerNote')}</p>
      <LegalLinks className={styles.legalLinks} linkClassName={styles.footerLink} />
      <a href={REPO_URL} className={styles.footerLink} target="_blank" rel="noopener noreferrer">
        {t('welcome.github')}
        <SrOnly> {t('welcome.opensInNewTab')}</SrOnly>
      </a>
    </footer>
  );
}
