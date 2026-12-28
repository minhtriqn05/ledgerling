import styles from './CountBadge.module.css';

const MOST = 99;

// How many are new, on the corner of the bell. For the eye: the name of what it stands on says it too.
export default function CountBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span className={styles.badge} aria-hidden="true">
      {count > MOST ? `${MOST}+` : count}
    </span>
  );
}
