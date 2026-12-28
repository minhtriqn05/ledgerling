import type { ReactNode } from 'react';
import Page from '../components/Page/Page.tsx';
import PageHeader from '../components/PageHeader/PageHeader.tsx';
import PageSection from '../components/PageSection/PageSection.tsx';
import Scene from '../components/Scene/Scene.tsx';
import ThemeChoice from '../components/More/ThemeChoice.tsx';
import Controls from './showcase/Controls.tsx';
import Fields from './showcase/Fields.tsx';
import Messages from './showcase/Messages.tsx';
import Numbers from './showcase/Numbers.tsx';
import Pictures from './showcase/Pictures.tsx';
import Tokens from './showcase/Tokens.tsx';
import styles from './ShowcasePage.module.css';

const SECTIONS: { name: string; content: () => ReactNode }[] = [
  { name: 'Colors, type, corners', content: () => <Tokens /> },
  { name: 'Buttons and choices', content: () => <Controls /> },
  { name: 'Fields', content: () => <Fields /> },
  { name: 'Money, people, categories', content: () => <Numbers /> },
  { name: 'Waiting, empty, wrong', content: () => <Messages /> },
  { name: 'Pictures', content: () => <Pictures /> },
];

// Every shared component in every state, on one page: for whoever changes one, and for e2e/showcase.spec.js, which checks all of
// them at once. Only a dev server and the build for the browser tests have it (App.tsx), so its words are not translated.
export default function ShowcasePage() {
  return (
    <main id="main" className={styles.page}>
      <Scene place="village" />
      <Page
        head={
          <PageHeader object="tiles" title="Components" subtitle="Every part of the app, to copy from.">
            <div className={styles.theme}>
              <ThemeChoice />
            </div>
          </PageHeader>
        }
      >
        {SECTIONS.map(({ name, content }) => (
          <PageSection key={name} title={name}>
            {content()}
          </PageSection>
        ))}
      </Page>
    </main>
  );
}
