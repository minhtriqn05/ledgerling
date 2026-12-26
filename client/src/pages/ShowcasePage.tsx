import { useState, type ReactNode } from 'react';
import { useDocumentTitle } from '../hooks/useDocumentTitle.ts';
import Card, { CardHeader } from '../components/Card/Card.tsx';
import PageTitle from '../components/PageTitle/PageTitle.tsx';
import ThemeToggle from '../components/ThemeToggle/ThemeToggle.tsx';
import Controls from './showcase/Controls.tsx';
import Fields from './showcase/Fields.tsx';
import Messages from './showcase/Messages.tsx';
import Numbers from './showcase/Numbers.tsx';
import Tokens from './showcase/Tokens.tsx';
import styles from './ShowcasePage.module.css';

const SECTIONS: { name: string; content: () => ReactNode }[] = [
  { name: 'Colors, type, corners', content: () => <Tokens /> },
  { name: 'Buttons and choices', content: () => <Controls /> },
  { name: 'Fields', content: () => <Fields /> },
  { name: 'Money, people, categories', content: () => <Numbers /> },
  { name: 'Waiting, empty, wrong', content: () => <Messages /> },
];

// Every shared component in every state, on one page: for whoever changes one, and for e2e/showcase.spec.js, which checks all of
// them at once. Only a dev server and the build for the browser tests have it (App.tsx), so its words are not translated.
export default function ShowcasePage() {
  useDocumentTitle('Components');
  const [narrow, setNarrow] = useState(false);

  return (
    <main id="main" className={styles.page} style={{ maxWidth: narrow ? 360 : undefined }}>
      <header className={styles.header}>
        <PageTitle>Components</PageTitle>
        <label className={styles.width}>
          <input type="checkbox" checked={narrow} onChange={(event) => setNarrow(event.target.checked)} />
          As wide as a phone
        </label>
        <ThemeToggle />
      </header>
      {SECTIONS.map(({ name, content }) => (
        <Card key={name} role="region" aria-label={name}>
          <CardHeader title={name} />
          {content()}
        </Card>
      ))}
    </main>
  );
}
