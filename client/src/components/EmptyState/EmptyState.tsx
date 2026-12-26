import type { ReactNode } from 'react';
import Card from '../Card/Card.tsx';
import EmptyArt, { type EmptyArtName } from './EmptyArt.tsx';
import styles from './EmptyState.module.css';

interface EmptyStateProps {
  art?: EmptyArtName;
  title: ReactNode;
  text: ReactNode;
  titleAs?: 'h1' | 'h2';
  children?: ReactNode;
}

// Shown instead of a list that has nothing in it: a picture (EmptyArt.tsx says which one), what is going on, and what to do
// next, with one or two buttons passed as children.
// titleAs: the heading level of the title; h2 under the title of a page, h1 when it is the whole page (FullPageMessage).
export default function EmptyState({ art = 'rise', title, text, titleAs: Title = 'h2', children }: EmptyStateProps) {
  return (
    <Card className={styles.empty}>
      <EmptyArt art={art} />
      <Title className={styles.title}>{title}</Title>
      <p className={styles.text}>{text}</p>
      {children && <div className={styles.actions}>{children}</div>}
    </Card>
  );
}
