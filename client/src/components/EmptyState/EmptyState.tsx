import type { ReactNode } from 'react';
import { objectPicture, type ObjectName } from '../GlassObject/objects.ts';
import styles from './EmptyState.module.css';

const PICTURE_SIZE = 150;

interface EmptyStateProps {
  object?: ObjectName;
  title: ReactNode;
  text: ReactNode;
  titleAs?: 'h1' | 'h2' | 'h3';
  children?: ReactNode;
}

// Shown instead of a list that has nothing in it: the glass thing of what is missing, what is going on, and what to do next, with one
// or two buttons passed as children.
// titleAs: the heading level of the title; h3 inside a part of a page, h1 when it is the whole page (FullPageMessage).
export default function EmptyState({ object = 'coin', title, text, titleAs: Title = 'h2', children }: EmptyStateProps) {
  return (
    <div className={styles.empty}>
      <img src={objectPicture(object)} width={PICTURE_SIZE} height={PICTURE_SIZE} alt="" loading="lazy" />
      <Title className={styles.title}>{title}</Title>
      <p className={styles.text}>{text}</p>
      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
