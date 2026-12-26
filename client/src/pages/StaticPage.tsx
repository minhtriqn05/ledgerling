import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { REPO_URL } from '../config/links.ts';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import BackButton from '../components/BackButton/BackButton.tsx';
import LanguageSwitcher from '../components/LanguageSwitcher/LanguageSwitcher.tsx';
import LegalLinks from '../components/LegalLinks/LegalLinks.tsx';
import Logo from '../components/Logo/Logo.tsx';
import styles from './StaticPage.module.css';

// The headings of each page; the text is in the translations: legal.<page>.<section>.title and .text
const SECTIONS = {
  about: ['what', 'who', 'built'],
  privacy: ['collect', 'where', 'control'],
  terms: ['use', 'data', 'warranty'],
};

// <a> in a text of these pages is the source code on GitHub. Trans gives it the words between the tags.
function SourceLink({ children }: { children?: ReactNode }) {
  return (
    <a href={REPO_URL} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

// About, Privacy and Terms: short pages of text, open to everybody. page: 'about' | 'privacy' | 'terms'.
export default function StaticPage({ page }: { page: keyof typeof SECTIONS }) {
  const { t } = useTranslation();
  useDocumentTitle(t(`legal.${page}.title`));

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/welcome" className={styles.brand}>
          <Logo size={34} turning />
        </Link>
        <LanguageSwitcher />
      </header>

      <main id="main" className={styles.main}>
        <BackButton to="/welcome" />
        <article className={styles.article}>
          <h1 className={styles.title}>{t(`legal.${page}.title`)}</h1>
          <p className={styles.lead}>{t(`legal.${page}.lead`)}</p>
          {SECTIONS[page].map((section) => (
            <section key={section}>
              <h2 className={styles.heading}>{t(`legal.${page}.${section}.title`)}</h2>
              <p className={styles.text}>
                <Trans i18nKey={`legal.${page}.${section}.text`} components={{ a: <SourceLink /> }} />
              </p>
            </section>
          ))}
        </article>
      </main>

      <footer className={styles.footer}>
        <p>{t('welcome.footerNote')}</p>
        <LegalLinks className={styles.links} linkClassName={styles.link} />
      </footer>
    </div>
  );
}
