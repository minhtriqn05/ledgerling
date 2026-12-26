import FittingNumber from '../../components/Amount/FittingNumber.jsx';
import Icon from '../../components/Icon.jsx';
import styles from './StatCard.module.css';

// A number card (Reports, Admin). tone: 'income' | 'expense' (the colors of data-hue, styles/global.css), or a look of its own:
// 'balance' (the vivid one, dark in both themes) | 'neutral'.
// value: undefined while it is on its way: its place is kept. children (optional) go under the value, e.g. a ChangeBadge.
export default function StatCard({ tone, icon, label, value, children }) {
  return (
    <article className={`${styles.card} ${styles[tone] ?? ''}`} data-hue={tone} data-tone={tone === 'balance' ? 'noir' : undefined}>
      <span className={styles.head}>
        <span className={styles.tile}>
          <Icon name={icon} size={18} />
        </span>
        <span className={styles.label}>{label}</span>
      </span>
      <FittingNumber className={styles.value} value={value} />
      {children && <div className={styles.extra}>{children}</div>}
    </article>
  );
}
