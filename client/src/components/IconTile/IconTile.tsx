import Icon, { type IconName } from '../Icon.tsx';
import styles from './IconTile.module.css';

// An icon on a soft tint, at the start of a row. tone: an accent name from tokens.css (sky, coral, teal...).
export default function IconTile({ icon, tone }: { icon: IconName; tone: string }) {
  return (
    <span className={styles.tile} style={{ '--tone': `var(--accent-${tone})` }}>
      <Icon name={icon} size={18} />
    </span>
  );
}
