import { useTopProgress } from '../../hooks/useTopProgress.ts';
import styles from './TopProgress.module.css';

// The thin bar along the top edge of the window, while somebody waits for a page, its numbers or a change.
// Decoration: the pages announce their own loading state to a screen reader.
export default function TopProgress() {
  if (!useTopProgress()) return null;

  return (
    <div className={styles.track} aria-hidden="true" data-testid="top-progress">
      <span className={styles.bar} />
    </div>
  );
}
