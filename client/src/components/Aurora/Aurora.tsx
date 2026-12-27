import styles from './Aurora.module.css';

// The soft light behind a hero: two round lights (emerald and ice) on a dark base, with a fine grain on top. Decoration only, and
// still: inside the app nothing moves without a reason. It fills its nearest positioned parent and takes its rounded corners.
export default function Aurora() {
  return (
    <span className={styles.aurora} aria-hidden="true">
      {[styles.emerald, styles.ice].map((light) => (
        <span key={light} className={`${styles.blob} ${light}`}>
          <span className="glow" />
        </span>
      ))}
    </span>
  );
}
