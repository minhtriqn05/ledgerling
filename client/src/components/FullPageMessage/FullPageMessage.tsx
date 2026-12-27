import { useRef, type ReactNode } from 'react';
import Logo from '../Logo/Logo.tsx';
import Scene from '../Scene/Scene.tsx';
import Mist from './Mist.tsx';
import styles from './FullPageMessage.module.css';

interface FullPageMessageProps {
  code?: string;
  title: ReactNode;
  text: ReactNode;
  children?: ReactNode;
}

// A whole-screen message without the sidebar, for the 404 page and the error screen: the coin has lost its way in the morning
// mist over the terraces. The mouse or a finger wipes the mist away; the way back (children: a button) is clear from the start.
// `code` is an optional big label above the title (e.g. "404").
// It must not use the router or any context, because the error screen is shown outside of them.
export default function FullPageMessage({ code, title, text, children }: FullPageMessageProps) {
  const ref = useRef<HTMLElement>(null);
  return (
    <main ref={ref} id="main" className={styles.page} data-tone="noir">
      <Scene side="below" panel light="dawn" />
      <div className={styles.coin}>
        <Logo size={112} showName={false} />
      </div>
      <Mist over={ref} />
      <div className={styles.words}>
        {code && <p className={styles.code}>{code}</p>}
        <h1 className={styles.title}>{title}</h1>
        <p className={styles.text}>{text}</p>
        {children && <div className={styles.actions}>{children}</div>}
      </div>
    </main>
  );
}
