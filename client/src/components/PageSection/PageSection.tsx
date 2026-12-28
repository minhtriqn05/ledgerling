import { useId, type ReactNode } from 'react';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './PageSection.module.css';

interface PageSectionProps {
  id?: string; // where an address leads to
  title: ReactNode;
  titleHidden?: boolean; // only for a screen reader: the content needs no words above it
  text?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

// A part of a page: its title with what can be done beside it, a few words (text), and the content below. Parts stand on the paper itself, without a box.
export default function PageSection({ id, title, titleHidden = false, text, actions, children }: PageSectionProps) {
  const titleId = useId();
  return (
    <section id={id} aria-labelledby={titleId} data-section="">
      {titleHidden ? (
        <SrOnly as="h2" id={titleId}>{title}</SrOnly>
      ) : (
        <div className={styles.head}>
          <h2 id={titleId}>{title}</h2>
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
      )}
      {text && <p className={styles.text}>{text}</p>}
      {children}
    </section>
  );
}

// The same with the title, a few words and the button in a column of their own, for a list that would be too wide alone
export function SideSection({ id, title, text, actions, children }: Omit<PageSectionProps, 'titleHidden'>) {
  const titleId = useId();
  return (
    <section id={id} className={styles.side} aria-labelledby={titleId} data-section="">
      <div className={styles.about}>
        <h2 id={titleId}>{title}</h2>
        {text && <p>{text}</p>}
        {actions && <div className={styles.beside}>{actions}</div>}
      </div>
      <div>{children}</div>
    </section>
  );
}

// Two parts next to each other, one below the other when the window is narrow
export function TwoSections({ children }: { children: ReactNode }) {
  return <div className={styles.two}>{children}</div>;
}
