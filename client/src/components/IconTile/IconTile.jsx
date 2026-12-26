import Icon from '../Icon.jsx';
import styles from './IconTile.module.css';

// An icon on a soft tint, at the start of a row. tone: an accent name from tokens.css (sky, coral, teal...).
export default function IconTile({ icon, tone }) {
  return (
    <span className={styles.tile} style={{ '--tone': `var(--accent-${tone})` }}>
      <Icon name={icon} size={18} />
    </span>
  );
}
