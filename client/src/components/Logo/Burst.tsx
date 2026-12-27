import styles from './Burst.module.css';

const SHARDS = [0, 45, 90, 135, 180, 225, 270, 315];

// What a press on the logo leaves behind: a ring at once, and another one with small square chips when the coin lands
export default function Burst() {
  return (
    <span className={styles.burst}>
      <span className={styles.ring} />
      <span className={styles.ring} />
      {SHARDS.map((angle) => (
        <span key={angle} className={styles.shard} style={{ '--shard': `${angle}deg` }} />
      ))}
    </span>
  );
}
