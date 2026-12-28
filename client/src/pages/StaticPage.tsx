import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { REPO_URL } from '../config/links.ts';
import { useDrawnHere } from '../hooks/useDrawnHere.ts';
import { useEarlyPress } from '../hooks/useEarlyPress.ts';
import type { ObjectName } from '../components/GlassObject/objects.ts';
import LegalLinks from '../components/LegalLinks/LegalLinks.tsx';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import { SideSection } from '../components/PageSection/PageSection.tsx';
import PublicBar from '../components/PublicBar/PublicBar.tsx';
import Scene from '../components/Scene/Scene.tsx';
import styles from './StaticPage.module.css';

// The headings of each page; the text is in the translations: legal.<page>.<section>.title and .text
const SECTIONS = {
  about: ['what', 'who', 'built'],
  privacy: ['collect', 'where', 'control', 'admins'],
  terms: ['use', 'data', 'warranty'],
};
const OBJECTS: Record<keyof typeof SECTIONS, ObjectName> = { about: 'coin', privacy: 'shield', terms: 'compass' };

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
  const drawnHere = useDrawnHere();
  const onPress = useEarlyPress();

  return (
    <div className={styles.page} onClickCapture={onPress}>
      {drawnHere && <Scene place="hills" />}
      <PublicBar />
      <main id="main" className={styles.main}>
        <Page head={<PageHeader object={OBJECTS[page]} title={t(`legal.${page}.title`)} subtitle={t(`legal.${page}.lead`)} />}>
          {SECTIONS[page].map((section) => (
            <SideSection key={section} title={t(`legal.${page}.${section}.title`)}>
              <p className={styles.text}>
                <Trans i18nKey={`legal.${page}.${section}.text`} components={{ a: <SourceLink /> }} />
              </p>
            </SideSection>
          ))}
          <footer className={styles.footer}>
            <p>{t('welcome.footerNote')}</p>
            <LegalLinks className={styles.links} linkClassName={styles.link} />
          </footer>
        </Page>
      </main>
    </div>
  );
}
