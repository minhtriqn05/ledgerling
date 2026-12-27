import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { SkeletonCards, SkeletonRows } from '../Skeleton/Skeleton.tsx';
import SrOnly from '../SrOnly/SrOnly.tsx';
import styles from './LoadingState.module.css';

// How long the first text stays before slowText replaces it
export const SLOW_AFTER_MS = 5000;

// While data loads. role="status" lets screen readers announce it.
// skeleton: 'rows' (a table / list) or 'cards' (a grid) draws grey placeholder shapes instead of the text;
//   the text is then only for screen readers. How many there are and how large (count, height ...) goes to those shapes
//   (Skeleton.tsx): they have the size of what comes, so nothing jumps when it is there.
// spacious: more room around the text, for a whole page instead of a card.
// fullScreen: fills the window, for the check of the stored session before any page shows.
// slowText: said instead after a few seconds (the free server can take a minute to wake up), so a long wait does not
//   look like a page that is stuck.
interface LoadingStateProps {
  children?: ReactNode;
  spacious?: boolean;
  fullScreen?: boolean;
  skeleton?: 'rows' | 'cards';
  slowText?: string;
  className?: string;
  // of the shapes (Skeleton.tsx)
  count?: number;
  height?: string;
  head?: boolean;
  minWidth?: string;
}

export default function LoadingState(props: LoadingStateProps) {
  const { children, spacious = false, fullScreen = false, skeleton, slowText, className, ...shape } = props;
  const { t } = useTranslation();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!slowText) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [slowText]);

  const text = slow ? slowText : children ?? t('common.loading');

  if (skeleton) {
    return (
      <div role="status" aria-busy="true" className={className}>
        <SrOnly>{text}</SrOnly>
        {skeleton === 'cards' ? <SkeletonCards {...shape} /> : <SkeletonRows {...shape} />}
      </div>
    );
  }

  const classes = [styles.loading, spacious && styles.spacious, fullScreen && styles.fullScreen].filter(Boolean).join(' ');

  return (
    <p className={classes} role="status">
      {text}
    </p>
  );
}
