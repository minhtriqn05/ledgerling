import type { ReactNode } from 'react';
import PageHeader from '../PageHeader/PageHeader.tsx';
import Scene from '../Scene/Scene.tsx';
import styles from './FullPageMessage.module.css';

interface FullPageMessageProps {
  title: string;
  text: ReactNode;
  children?: ReactNode;
}

// A message that takes the whole window, without the menu: the 404 page of a visitor, a server that does not answer, and the error
// screen. The compass stands in the valley; the way back is one button (children).
// It must not use the router or any context that throws, because the error screen is shown outside of them.
export default function FullPageMessage({ title, text, children }: FullPageMessageProps) {
  return (
    <main id="main" className={styles.page}>
      <Scene place="full" />
      <PageHeader object="compass" title={title} subtitle={text}>
        {children}
      </PageHeader>
    </main>
  );
}
